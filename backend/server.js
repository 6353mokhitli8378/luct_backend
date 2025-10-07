const express = require("express")
const mongoose = require("mongoose")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const cors = require("cors")
require("dotenv").config()

const app = express()
app.use(cors())
app.use(express.json())

// Connect to MongoDB
mongoose
  .connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/faculty_reporting")
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => {
    console.error("❌ MongoDB Error:", err.message)
    process.exit(1)
  })

// Database Schemas
const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["Student", "Lecturer", "PRL", "PL"], required: true },
    name: { type: String, required: true },
  },
  { timestamps: true },
)

const monitoringSchema = new mongoose.Schema({
  lecturerId: String,
  lecturerName: String,
  studentBehavior: String,
  attendanceNotes: String,
  submittedAt: Date,
})

const ratingSchema = new mongoose.Schema({
  studentId: String,
  studentName: String,
  lecturerId: String,
  lecturerName: String,
  performanceRating: Number,
  comments: String,
  program: String,
  module: String,
  ratingType: { type: String, enum: ["lecturer-to-student", "student-to-lecturer"], required: true },
  submittedAt: Date,
})

const challengeSchema = new mongoose.Schema({
  reporterId: String,
  reporterName: String,
  reporterType: String,
  issue: String,
  description: String,
  program: String,
  submittedAt: Date,
})

const weeklyReportSchema = new mongoose.Schema({
  lecturerId: String,
  lecturerName: String,
  reportData: Object,
  submittedAt: Date,
})

const academicReportSchema = new mongoose.Schema({
  principalLecturerId: String,
  courseCode: String,
  courseName: String,
  lecturer: String,
  semester: String,
  totalStudents: Number,
  averageGrade: Number,
  passRate: Number,
  attendanceRate: Number,
  status: String,
  submittedAt: Date,
})

const groupReportSchema = new mongoose.Schema({
  principalLecturerId: String,
  reports: [academicReportSchema],
  monitoring: [monitoringSchema],
  challenges: [challengeSchema],
  weeklyReports: [weeklyReportSchema],
  studentRatings: [ratingSchema],
  summary: Object,
  submittedAt: Date,
  submittedToProgramLeader: Boolean,
})

const timetableSchema = new mongoose.Schema({
  program: String,
  year: String,
  timetable: [
    {
      day: String,
      time: String,
      subject: String,
      location: String,
      lecturer: String,
    },
  ],
  approvedAt: Date,
})

// Create Models
const User = mongoose.model("User", userSchema)
const Monitoring = mongoose.model("Monitoring", monitoringSchema)
const Rating = mongoose.model("Rating", ratingSchema)
const Challenge = mongoose.model("Challenge", challengeSchema)
const WeeklyReport = mongoose.model("WeeklyReport", weeklyReportSchema)
const AcademicReport = mongoose.model("AcademicReport", academicReportSchema)
const GroupReport = mongoose.model("GroupReport", groupReportSchema)
const Timetable = mongoose.model("Timetable", timetableSchema)

// Auth Middleware
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: "No token provided" })
  const token = authHeader.split(" ")[1]
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "defaultSecretKey")
    req.user = decoded.user
    console.log("[v0] Auth middleware - User:", req.user)
    next()
  } catch (err) {
    console.error("[v0] Auth error:", err.message)
    res.status(401).json({ error: "Invalid token" })
  }
}

// Auth Routes
app.get("/api/auth/me", authMiddleware, async (req, res) => {
  try {
    console.log("[v0] /api/auth/me - User ID:", req.user.id)
    const user = await User.findById(req.user.id).select("-password")
    if (!user) return res.status(404).json({ error: "User not found" })
    res.json({ user })
  } catch (err) {
    console.error("[v0] Error in /api/auth/me:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.post("/api/register", async (req, res) => {
  const { username, email, password, role, name } = req.body

  console.log("[v0] Register attempt:", { username, email, role, name })

  if (!username || !email || !password || !role || !name) {
    return res.status(400).json({ error: "Please enter all fields" })
  }

  try {
    const existingUser = await User.findOne({ $or: [{ email }, { username }] })
    if (existingUser) {
      return res.status(400).json({
        error: existingUser.email === email ? "Email already exists" : "Username already exists",
      })
    }

    const salt = await bcrypt.genSalt(10)
    const hashedPassword = await bcrypt.hash(password, salt)

    const user = new User({
      username,
      email,
      password: hashedPassword,
      role,
      name,
    })

    await user.save()
    console.log("[v0] User registered successfully:", user._id)

    const payload = {
      user: {
        id: user._id.toString(),
        role: user.role,
        name: user.name,
      },
    }

    jwt.sign(payload, process.env.JWT_SECRET || "defaultSecretKey", { expiresIn: "1h" }, (err, token) => {
      if (err) throw err
      res.json({ success: true, token, user: { id: user._id.toString(), role: user.role, name: user.name } })
    })
  } catch (err) {
    console.error("[v0] Registration error:", err.message)
    if (err.code === 11000) {
      return res.status(400).json({ error: "A unique field (username or email) already exists" })
    }
    res.status(500).json({ error: "Server error" })
  }
})

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body

  console.log("[v0] Login attempt:", email)

  if (!email || !password) {
    return res.status(400).json({ error: "Please enter email and password" })
  }

  try {
    const user = await User.findOne({ email })
    if (!user) {
      console.log("[v0] User not found:", email)
      return res.status(400).json({ error: "Invalid Credentials" })
    }

    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) {
      console.log("[v0] Password mismatch for:", email)
      return res.status(400).json({ error: "Invalid Credentials" })
    }

    console.log("[v0] Login successful:", user._id, user.role)

    const payload = {
      user: {
        id: user._id.toString(),
        role: user.role,
        name: user.name,
      },
    }

    jwt.sign(payload, process.env.JWT_SECRET || "defaultSecretKey", { expiresIn: "1h" }, (err, token) => {
      if (err) throw err
      res.json({ success: true, token, user: { id: user._id.toString(), role: user.role, name: user.name } })
    })
  } catch (err) {
    console.error("[v0] Login error:", err.message)
    res.status(500).json({ error: "Server error" })
  }
})

// Student Routes
app.get("/api/student/timetables", authMiddleware, async (req, res) => {
  if (req.user.role !== "Student") {
    console.log("[v0] Access denied - not a student:", req.user.role)
    return res.status(403).json({ error: "Access denied" })
  }
  try {
    console.log("[v0] Fetching timetables for student:", req.user.id)
    const timetables = await Timetable.find().sort({ approvedAt: -1 })
    console.log("[v0] Found timetables:", timetables.length)
    res.json({ success: true, data: timetables })
  } catch (err) {
    console.error("[v0] Error fetching timetables:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.get("/api/student/timetable-programs", authMiddleware, async (req, res) => {
  if (req.user.role !== "Student") return res.status(403).json({ error: "Access denied" })
  try {
    const programs = await Timetable.find().distinct("program")
    const programData = await Promise.all(
      programs.map(async (program) => {
        const years = await Timetable.find({ program }).distinct("year")
        return { program, years }
      }),
    )
    res.json({ success: true, data: programData })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.get("/api/student/my-ratings", authMiddleware, async (req, res) => {
  if (req.user.role !== "Student") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v0] Fetching ratings for student:", req.user.id)
    const ratings = await Rating.find({
      studentId: req.user.id,
      ratingType: "lecturer-to-student",
    }).sort({ submittedAt: -1 })
    console.log("[v0] Found ratings:", ratings.length)
    res.json({ success: true, data: ratings })
  } catch (err) {
    console.error("[v0] Error fetching student ratings:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.post("/api/student/challenges", authMiddleware, async (req, res) => {
  if (req.user.role !== "Student") return res.status(403).json({ error: "Access denied" })
  try {
    const { issue, description, program } = req.body

    if (!issue || !description) {
      return res.status(400).json({ error: "Issue and description are required" })
    }

    console.log("[v0] Student submitting challenge:", req.user.id)
    const challengeReport = new Challenge({
      reporterId: req.user.id,
      reporterName: req.user.name,
      reporterType: "Student",
      issue,
      description,
      program,
      submittedAt: new Date(),
    })
    await challengeReport.save()
    console.log("[v0] Challenge submitted successfully")
    res.status(201).json({ success: true, msg: "Challenge report submitted successfully to PRL" })
  } catch (err) {
    console.error("[v0] Error submitting challenge:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.post("/api/student/lecturer-ratings", authMiddleware, async (req, res) => {
  if (req.user.role !== "Student") return res.status(403).json({ error: "Access denied" })
  try {
    const { lecturerId, lecturerName, rating, feedback, program, module } = req.body

    if (!lecturerName || !rating) {
      return res.status(400).json({ error: "Lecturer name and rating are required" })
    }

    console.log("[v0] Student submitting lecturer rating:", req.user.id)
    const ratingReport = new Rating({
      studentId: req.user.id,
      studentName: req.user.name,
      lecturerId: lecturerId || "unknown",
      lecturerName,
      performanceRating: rating,
      comments: feedback,
      program,
      module,
      ratingType: "student-to-lecturer",
      submittedAt: new Date(),
    })
    await ratingReport.save()
    console.log("[v0] Lecturer rating submitted successfully")
    res.status(201).json({ success: true, msg: "Rating submitted successfully to PRL" })
  } catch (err) {
    console.error("[v0] Error submitting lecturer rating:", err.message)
    res.status(500).json({ error: err.message })
  }
})

// Lecturer Routes
app.post("/api/lecturer/monitoring", authMiddleware, async (req, res) => {
  if (req.user.role !== "Lecturer") return res.status(403).json({ error: "Access denied" })
  try {
    const { studentBehavior, attendanceNotes } = req.body

    if (!studentBehavior || !attendanceNotes) {
      return res.status(400).json({ error: "Student behavior and attendance notes are required" })
    }

    console.log("[v0] Lecturer submitting monitoring report:", req.user.id)
    const monitoringReport = new Monitoring({
      lecturerId: req.user.id,
      lecturerName: req.user.name,
      studentBehavior,
      attendanceNotes,
      submittedAt: new Date(),
    })
    await monitoringReport.save()
    console.log("[v0] Monitoring report submitted successfully")
    res.status(201).json({ success: true, msg: "Monitoring report submitted successfully to PRL" })
  } catch (err) {
    console.error("[v0] Error submitting monitoring:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.post("/api/lecturer/ratings", authMiddleware, async (req, res) => {
  if (req.user.role !== "Lecturer") return res.status(403).json({ error: "Access denied" })
  try {
    const { studentId, studentName, performanceRating, comments, program, module } = req.body

    if (!studentId || !studentName || !performanceRating) {
      return res.status(400).json({ error: "Student ID, name, and rating are required" })
    }

    console.log("[v0] Lecturer submitting student rating:", req.user.id)
    const rating = new Rating({
      studentId: String(studentId),
      studentName,
      lecturerId: req.user.id,
      lecturerName: req.user.name,
      performanceRating,
      comments,
      program,
      module,
      ratingType: "lecturer-to-student",
      submittedAt: new Date(),
    })
    await rating.save()
    console.log("[v0] Student rating submitted successfully")
    res.status(201).json({ success: true, msg: "Rating submitted successfully to student" })
  } catch (err) {
    console.error("[v0] Error submitting rating:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.post("/api/lecturer/challenges", authMiddleware, async (req, res) => {
  if (req.user.role !== "Lecturer") return res.status(403).json({ error: "Access denied" })
  try {
    const { issue, description, program } = req.body

    if (!issue || !description) {
      return res.status(400).json({ error: "Issue and description are required" })
    }

    console.log("[v0] Lecturer submitting challenge:", req.user.id)
    const challengeReport = new Challenge({
      reporterId: req.user.id,
      reporterName: req.user.name,
      reporterType: "Lecturer",
      issue,
      description,
      program,
      submittedAt: new Date(),
    })
    await challengeReport.save()
    console.log("[v0] Challenge submitted successfully")
    res.status(201).json({ success: true, msg: "Challenge report submitted successfully to PRL" })
  } catch (err) {
    console.error("[v0] Error submitting challenge:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.post("/api/lecturer/weekly-reports", authMiddleware, async (req, res) => {
  if (req.user.role !== "Lecturer") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v0] Lecturer submitting weekly report:", req.user.id)
    const weeklyReport = new WeeklyReport({
      lecturerId: req.user.id,
      lecturerName: req.user.name,
      reportData: req.body,
      submittedAt: new Date(),
    })
    await weeklyReport.save()
    console.log("[v0] Weekly report submitted successfully")
    res.status(201).json({ success: true, msg: "Weekly report submitted successfully to PRL" })
  } catch (err) {
    console.error("[v0] Error submitting weekly report:", err.message)
    res.status(500).json({ error: err.message })
  }
})

// Principal Lecturer Routes
app.get("/api/principal-lecturer/reports", authMiddleware, async (req, res) => {
  if (req.user.role !== "PRL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v0] PRL fetching all reports")
    const monitoring = await Monitoring.find().sort({ submittedAt: -1 })
    const challenges = await Challenge.find().sort({ submittedAt: -1 })
    const weeklyReports = await WeeklyReport.find().sort({ submittedAt: -1 })
    const studentRatings = await Rating.find({ ratingType: "student-to-lecturer" }).sort({ submittedAt: -1 })

    console.log(
      "[v0] Reports found - Monitoring:",
      monitoring.length,
      "Challenges:",
      challenges.length,
      "Weekly:",
      weeklyReports.length,
      "Student Ratings:",
      studentRatings.length,
    )

    res.json({ success: true, monitoring, challenges, weeklyReports, studentRatings })
  } catch (err) {
    console.error("[v0] Error fetching PRL reports:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.get("/api/principal-lecturer/comprehensive-reports", authMiddleware, async (req, res) => {
  if (req.user.role !== "PRL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v0] PRL fetching comprehensive reports for group submission")

    const monitoring = await Monitoring.find().sort({ submittedAt: -1 })
    const challenges = await Challenge.find().sort({ submittedAt: -1 })
    const weeklyReports = await WeeklyReport.find().sort({ submittedAt: -1 })
    const studentRatings = await Rating.find({ ratingType: "student-to-lecturer" }).sort({ submittedAt: -1 })
    const academicReports = await AcademicReport.find({ principalLecturerId: req.user.id }).sort({ submittedAt: -1 })

    // Calculate summary statistics
    const totalReports =
      monitoring.length + challenges.length + weeklyReports.length + studentRatings.length + academicReports.length
    const averageStudentRating =
      studentRatings.length > 0
        ? (studentRatings.reduce((sum, r) => sum + r.performanceRating, 0) / studentRatings.length).toFixed(2)
        : 0

    console.log("[v0] Comprehensive reports compiled - Total:", totalReports)

    res.json({
      success: true,
      data: {
        monitoring,
        challenges,
        weeklyReports,
        studentRatings,
        academicReports,
        summary: {
          totalReports,
          monitoringCount: monitoring.length,
          challengesCount: challenges.length,
          weeklyReportsCount: weeklyReports.length,
          studentRatingsCount: studentRatings.length,
          academicReportsCount: academicReports.length,
          averageStudentRating,
        },
      },
    })
  } catch (err) {
    console.error("[v0] Error fetching comprehensive reports:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.post("/api/principal-lecturer/academic-reports", authMiddleware, async (req, res) => {
  if (req.user.role !== "PRL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v0] PRL saving academic reports")
    const reports = req.body.map((reportData) => ({
      ...reportData,
      principalLecturerId: req.user.id,
      submittedAt: new Date(),
    }))
    await AcademicReport.insertMany(reports)
    console.log("[v0] Academic reports saved:", reports.length)
    res.status(201).json({ success: true, msg: "Academic reports saved successfully" })
  } catch (err) {
    console.error("[v0] Error saving academic reports:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.post("/api/principal-lecturer/submit-group-reports", authMiddleware, async (req, res) => {
  if (req.user.role !== "PRL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v0] PRL submitting comprehensive group reports to PL")

    const { academicReports, monitoring, challenges, weeklyReports, studentRatings, summary } = req.body

    const groupReport = new GroupReport({
      principalLecturerId: req.user.id,
      reports: academicReports || [],
      monitoring: monitoring || [],
      challenges: challenges || [],
      weeklyReports: weeklyReports || [],
      studentRatings: studentRatings || [],
      summary: summary || {},
      submittedAt: new Date(),
      submittedToProgramLeader: true,
    })

    await groupReport.save()
    console.log("[v0] Comprehensive group reports submitted successfully")
    res.json({ success: true, msg: "Comprehensive group reports submitted successfully to Program Leader" })
  } catch (err) {
    console.error("[v0] Error submitting group reports:", err.message)
    res.status(500).json({ error: err.message })
  }
})

// Program Leader Routes
app.get("/api/program-leader/group-reports", authMiddleware, async (req, res) => {
  if (req.user.role !== "PL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v0] PL fetching group reports")
    const groupReports = await GroupReport.find({ submittedToProgramLeader: true }).sort({ submittedAt: -1 })
    console.log("[v0] Found group reports:", groupReports.length)
    res.json({ success: true, data: groupReports })
  } catch (err) {
    console.error("[v0] Error fetching group reports:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.post("/api/program-leader/timetables", authMiddleware, async (req, res) => {
  if (req.user.role !== "PL") return res.status(403).json({ error: "Access denied" })
  try {
    const { program, year, timetable } = req.body

    if (!program || !year || !timetable) {
      return res.status(400).json({ error: "Program, year, and timetable are required" })
    }

    const cleanedTimetable = timetable.map((session) => ({
      day: session.day || "",
      time: session.time || "",
      subject: session.subject && session.subject !== "" ? session.subject : "-",
      location: session.location || "",
      lecturer: session.lecturer && session.lecturer !== "" ? session.lecturer : "-",
    }))

    console.log("[v0] PL submitting timetable for:", program, year)
    console.log("[v0] Timetable sessions:", cleanedTimetable.length)

    const existingTimetable = await Timetable.findOne({ program, year })

    if (existingTimetable) {
      existingTimetable.timetable = cleanedTimetable
      existingTimetable.approvedAt = new Date()
      await existingTimetable.save()
      console.log("[v0] Timetable updated successfully")
      res.json({ success: true, msg: "Timetable updated successfully", data: existingTimetable })
    } else {
      const newTimetable = new Timetable({
        program,
        year,
        timetable: cleanedTimetable,
        approvedAt: new Date(),
      })
      await newTimetable.save()
      console.log("[v0] Timetable created successfully")
      res.status(201).json({ success: true, msg: "Timetable created successfully", data: newTimetable })
    }
  } catch (err) {
    console.error("[v0] Error submitting timetable:", err.message)
    res.status(500).json({ error: err.message })
  }
})

app.get("/api/program-leader/timetables", authMiddleware, async (req, res) => {
  if (req.user.role !== "PL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v0] PL fetching timetables")
    const timetables = await Timetable.find().sort({ approvedAt: -1 })
    console.log("[v0] Found timetables:", timetables.length)
    res.json({ success: true, data: timetables })
  } catch (err) {
    console.error("[v0] Error fetching timetables:", err.message)
    res.status(500).json({ error: err.message })
  }
})

const PORT = process.env.PORT || 5000
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`))
