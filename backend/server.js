const express = require("express")
const mongoose = require("mongoose")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const cors = require("cors")
require("dotenv").config()

const app = express()

// Enhanced CORS configuration
app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:3000",
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))

app.use(express.json())

// MongoDB Atlas Connection with enhanced options
const mongoURI = process.env.MONGO_URI || `mongodb+srv://${process.env.MONGODB_USERNAME}:${process.env.MONGODB_PASSWORD}@${process.env.MONGODB_CLUSTER}/${process.env.MONGODB_DBNAME}?retryWrites=true&w=majority`

console.log("🔗 Attempting to connect to MongoDB Atlas...")

// Enhanced MongoDB connection with better error handling
mongoose.connect(mongoURI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  retryWrites: true,
  w: 'majority',
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
})
.then(() => {
  console.log("✅ MongoDB Atlas Connected Successfully")
  console.log(`📊 Database: ${process.env.MONGODB_DBNAME || 'Not specified'}`)
})
.catch((err) => {
  console.error("❌ MongoDB Connection Error:", err.message)
  console.log("💡 Troubleshooting tips:")
  console.log("1. Check your MongoDB Atlas credentials in .env file")
  console.log("2. Verify your IP is whitelisted in MongoDB Atlas")
  console.log("3. Check your cluster is running")
  console.log("4. Verify network connectivity")
  process.exit(1)
})

// MongoDB connection event handlers
mongoose.connection.on('connected', () => {
  console.log('📊 Mongoose connected to MongoDB Atlas')
})

mongoose.connection.on('error', (err) => {
  console.error('📊 Mongoose connection error:', err)
})

mongoose.connection.on('disconnected', () => {
  console.log('📊 Mongoose disconnected from MongoDB Atlas')
  console.log('🔄 Attempting to reconnect...')
})

// Handle application termination
process.on('SIGINT', async () => {
  await mongoose.connection.close()
  console.log('📊 MongoDB connection closed through app termination')
  process.exit(0)
})

// Enhanced Database Schemas with validation
const userSchema = new mongoose.Schema(
  {
    username: { 
      type: String, 
      required: [true, "Username is required"], 
      unique: true,
      trim: true,
      minlength: [3, "Username must be at least 3 characters long"]
    },
    email: { 
      type: String, 
      required: [true, "Email is required"], 
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, "Please enter a valid email"]
    },
    password: { 
      type: String, 
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters long"]
    },
    role: { 
      type: String, 
      enum: ["Student", "Lecturer", "PRL", "PL"], 
      required: [true, "Role is required"] 
    },
    name: { 
      type: String, 
      required: [true, "Name is required"],
      trim: true
    },
    program: { 
      type: String, 
      default: "" 
    },
    year: { 
      type: String, 
      default: "" 
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  { 
    timestamps: true 
  }
)

const monitoringSchema = new mongoose.Schema({
  lecturerId: {
    type: String,
    required: true
  },
  lecturerName: {
    type: String,
    required: true
  },
  studentBehavior: {
    type: String,
    required: true
  },
  attendanceNotes: {
    type: String,
    required: true
  },
  program: {
    type: String,
    default: ""
  },
  submittedAt: {
    type: Date,
    default: Date.now
  }
})

const ratingSchema = new mongoose.Schema({
  studentId: {
    type: String,
    required: true
  },
  studentName: {
    type: String,
    required: true
  },
  lecturerId: {
    type: String,
    required: true
  },
  lecturerName: {
    type: String,
    required: true
  },
  performanceRating: {
    type: Number,
    required: true,
    min: [1, "Rating must be at least 1"],
    max: [5, "Rating cannot exceed 5"]
  },
  comments: {
    type: String,
    default: ""
  },
  program: {
    type: String,
    default: ""
  },
  module: {
    type: String,
    default: ""
  },
  ratingType: { 
    type: String, 
    enum: ["lecturer-to-student", "student-to-lecturer"], 
    required: true 
  },
  submittedAt: {
    type: Date,
    default: Date.now
  }
})

const challengeSchema = new mongoose.Schema({
  reporterId: {
    type: String,
    required: true
  },
  reporterName: {
    type: String,
    required: true
  },
  reporterType: {
    type: String,
    required: true
  },
  issue: {
    type: String,
    required: true
  },
  description: {
    type: String,
    required: true
  },
  program: {
    type: String,
    default: ""
  },
  status: {
    type: String,
    enum: ["pending", "resolved", "in-progress"],
    default: "pending"
  },
  submittedAt: {
    type: Date,
    default: Date.now
  }
})

const weeklyReportSchema = new mongoose.Schema({
  lecturerId: {
    type: String,
    required: true
  },
  lecturerName: {
    type: String,
    required: true
  },
  reportData: {
    type: Object,
    required: true
  },
  week: {
    type: String,
    required: true
  },
  program: {
    type: String,
    default: ""
  },
  submittedAt: {
    type: Date,
    default: Date.now
  }
})

const academicReportSchema = new mongoose.Schema({
  principalLecturerId: {
    type: String,
    required: true
  },
  courseCode: {
    type: String,
    required: true
  },
  courseName: {
    type: String,
    required: true
  },
  lecturer: {
    type: String,
    required: true
  },
  semester: {
    type: String,
    required: true
  },
  totalStudents: {
    type: Number,
    required: true,
    min: 0
  },
  averageGrade: {
    type: Number,
    required: true,
    min: 0,
    max: 100
  },
  passRate: {
    type: Number,
    required: true,
    min: 0,
    max: 100
  },
  attendanceRate: {
    type: Number,
    required: true,
    min: 0,
    max: 100
  },
  status: {
    type: String,
    enum: ["excellent", "good", "average", "needs-improvement"],
    default: "average"
  },
  program: {
    type: String,
    required: true
  },
  submittedAt: {
    type: Date,
    default: Date.now
  }
})

const groupReportSchema = new mongoose.Schema({
  principalLecturerId: {
    type: String,
    required: true
  },
  principalLecturerName: {
    type: String,
    required: true
  },
  reports: [academicReportSchema],
  monitoring: [monitoringSchema],
  challenges: [challengeSchema],
  weeklyReports: [weeklyReportSchema],
  studentRatings: [ratingSchema],
  summary: {
    type: Object,
    required: true
  },
  program: {
    type: String,
    required: true
  },
  semester: {
    type: String,
    required: true
  },
  submittedAt: {
    type: Date,
    default: Date.now
  },
  submittedToProgramLeader: {
    type: Boolean,
    default: false
  }
})

const timetableSchema = new mongoose.Schema({
  program: {
    type: String,
    required: true
  },
  year: {
    type: String,
    required: true
  },
  timetable: [
    {
      day: {
        type: String,
        required: true
      },
      time: {
        type: String,
        required: true
      },
      subject: {
        type: String,
        required: true
      },
      location: {
        type: String,
        required: true
      },
      lecturer: {
        type: String,
        required: true
      },
      moduleCode: {
        type: String,
        default: ""
      }
    },
  ],
  approvedAt: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  },
  approvedBy: {
    type: String,
    required: true
  },
  semester: {
    type: String,
    default: "Spring 2024"
  }
})

// Create Models with enhanced indexing
const User = mongoose.model("User", userSchema)
const Monitoring = mongoose.model("Monitoring", monitoringSchema)
const Rating = mongoose.model("Rating", ratingSchema)
const Challenge = mongoose.model("Challenge", challengeSchema)
const WeeklyReport = mongoose.model("WeeklyReport", weeklyReportSchema)
const AcademicReport = mongoose.model("AcademicReport", academicReportSchema)
const GroupReport = mongoose.model("GroupReport", groupReportSchema)
const Timetable = mongoose.model("Timetable", timetableSchema)

// Create indexes for better performance
User.createIndexes()
Rating.createIndexes()
Timetable.createIndexes()

// Enhanced Auth Middleware
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization
  if (!authHeader) {
    return res.status(401).json({ error: "No token provided" })
  }
  
  const token = authHeader.split(" ")[1]
  if (!token) {
    return res.status(401).json({ error: "Invalid token format" })
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "defaultSecretKey")
    req.user = decoded.user
    console.log("[v1] Auth middleware - User:", req.user)
    next()
  } catch (err) {
    console.error("[v1] Auth error:", err.message)
    res.status(401).json({ error: "Invalid token" })
  }
}

// Database connection check middleware
const dbCheckMiddleware = (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ 
      error: "Database connection unavailable", 
      readyState: mongoose.connection.readyState 
    })
  }
  next()
}

// Enhanced Auth Routes
app.get("/api/auth/me", authMiddleware, dbCheckMiddleware, async (req, res) => {
  try {
    console.log("[v1] /api/auth/me - User ID:", req.user.id)
    const user = await User.findById(req.user.id).select("-password")
    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }
    if (!user.isActive) {
      return res.status(403).json({ error: "Account is deactivated" })
    }
    res.json({ user })
  } catch (err) {
    console.error("[v1] Error in /api/auth/me:", err.message)
    res.status(500).json({ error: "Server error" })
  }
})

app.post("/api/register", dbCheckMiddleware, async (req, res) => {
  const { username, email, password, role, name, program, year } = req.body

  console.log("[v1] Register attempt:", { username, email, role, name, program, year })

  if (!username || !email || !password || !role || !name) {
    return res.status(400).json({ error: "Please enter all required fields" })
  }

  try {
    const existingUser = await User.findOne({ $or: [{ email }, { username }] })
    if (existingUser) {
      return res.status(400).json({
        error: existingUser.email === email ? "Email already exists" : "Username already exists",
      })
    }

    const salt = await bcrypt.genSalt(parseInt(process.env.BCRYPT_SALT_ROUNDS) || 10)
    const hashedPassword = await bcrypt.hash(password, salt)

    const user = new User({
      username,
      email,
      password: hashedPassword,
      role,
      name,
      program: program || "",
      year: year || "",
    })

    await user.save()
    console.log("[v1] User registered successfully:", user._id)

    const payload = {
      user: {
        id: user._id.toString(),
        role: user.role,
        name: user.name,
        program: user.program,
        year: user.year,
      },
    }

    jwt.sign(
      payload, 
      process.env.JWT_SECRET || "defaultSecretKey", 
      { expiresIn: process.env.JWT_EXPIRES_IN || "1h" }, 
      (err, token) => {
        if (err) {
          console.error("[v1] JWT signing error:", err.message)
          return res.status(500).json({ error: "Server error" })
        }
        res.json({ 
          success: true, 
          token, 
          user: { 
            id: user._id.toString(), 
            role: user.role, 
            name: user.name,
            program: user.program,
            year: user.year
          } 
        })
      }
    )
  } catch (err) {
    console.error("[v1] Registration error:", err.message)
    if (err.code === 11000) {
      return res.status(400).json({ error: "A unique field (username or email) already exists" })
    }
    res.status(500).json({ error: "Server error during registration" })
  }
})

app.post("/api/login", dbCheckMiddleware, async (req, res) => {
  const { email, password } = req.body

  console.log("[v1] Login attempt:", email)

  if (!email || !password) {
    return res.status(400).json({ error: "Please enter email and password" })
  }

  try {
    const user = await User.findOne({ email })
    if (!user) {
      console.log("[v1] User not found:", email)
      return res.status(400).json({ error: "Invalid Credentials" })
    }

    if (!user.isActive) {
      console.log("[v1] Deactivated account login attempt:", email)
      return res.status(403).json({ error: "Account is deactivated" })
    }

    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) {
      console.log("[v1] Password mismatch for:", email)
      return res.status(400).json({ error: "Invalid Credentials" })
    }

    console.log("[v1] Login successful:", user._id, user.role)

    const payload = {
      user: {
        id: user._id.toString(),
        role: user.role,
        name: user.name,
        program: user.program,
        year: user.year,
      },
    }

    jwt.sign(
      payload, 
      process.env.JWT_SECRET || "defaultSecretKey", 
      { expiresIn: process.env.JWT_EXPIRES_IN || "1h" }, 
      (err, token) => {
        if (err) {
          console.error("[v1] JWT signing error:", err.message)
          return res.status(500).json({ error: "Server error" })
        }
        res.json({ 
          success: true, 
          token, 
          user: { 
            id: user._id.toString(), 
            role: user.role, 
            name: user.name,
            program: user.program,
            year: user.year
          } 
        })
      }
    )
  } catch (err) {
    console.error("[v1] Login error:", err.message)
    res.status(500).json({ error: "Server error during login" })
  }
})

// Enhanced Student Routes
app.get("/api/student/timetables", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "Student") {
    console.log("[v1] Access denied - not a student:", req.user.role)
    return res.status(403).json({ error: "Access denied" })
  }
  try {
    console.log("[v1] Fetching timetables for student:", req.user.id)
    
    const student = await User.findById(req.user.id)
    let query = { isActive: true }
    
    if (student.program && student.year) {
      query.program = student.program
      query.year = student.year
      console.log(`[v1] Filtering timetables for student's program: ${student.program}, year: ${student.year}`)
    }
    
    const timetables = await Timetable.find(query).sort({ approvedAt: -1 })
    console.log("[v1] Found timetables:", timetables.length)
    res.json({ success: true, data: timetables })
  } catch (err) {
    console.error("[v1] Error fetching timetables:", err.message)
    res.status(500).json({ error: "Failed to fetch timetables" })
  }
})

app.get("/api/student/timetable-programs", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "Student") return res.status(403).json({ error: "Access denied" })
  try {
    const programs = await Timetable.find({ isActive: true }).distinct("program")
    const programData = await Promise.all(
      programs.map(async (program) => {
        const years = await Timetable.find({ program, isActive: true }).distinct("year")
        return { program, years }
      }),
    )
    res.json({ success: true, data: programData })
  } catch (err) {
    console.error("[v1] Error fetching timetable programs:", err.message)
    res.status(500).json({ error: "Failed to fetch programs" })
  }
})

app.get("/api/student/my-timetable", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "Student") return res.status(403).json({ error: "Access denied" })
  try {
    const student = await User.findById(req.user.id)
    if (!student.program || !student.year) {
      return res.json({ success: true, data: null, message: "Student program/year not set" })
    }

    console.log(`[v1] Fetching personal timetable for student: ${student.program} - ${student.year}`)
    const timetable = await Timetable.findOne({ 
      program: student.program, 
      year: student.year, 
      isActive: true 
    }).sort({ approvedAt: -1 })

    res.json({ success: true, data: timetable })
  } catch (err) {
    console.error("[v1] Error fetching personal timetable:", err.message)
    res.status(500).json({ error: "Failed to fetch timetable" })
  }
})

app.put("/api/student/update-program", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "Student") return res.status(403).json({ error: "Access denied" })
  try {
    const { program, year } = req.body
    if (!program || !year) {
      return res.status(400).json({ error: "Program and year are required" })
    }

    await User.findByIdAndUpdate(req.user.id, { program, year })
    console.log(`[v1] Updated student ${req.user.id} program to ${program}, year to ${year}`)
    
    res.json({ success: true, message: "Program and year updated successfully" })
  } catch (err) {
    console.error("[v1] Error updating student program:", err.message)
    res.status(500).json({ error: "Failed to update program" })
  }
})

app.get("/api/student/my-ratings", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "Student") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v1] Fetching ratings for student:", req.user.id)
    const ratings = await Rating.find({
      studentId: req.user.id,
      ratingType: "lecturer-to-student",
    }).sort({ submittedAt: -1 })
    console.log("[v1] Found ratings:", ratings.length)
    res.json({ success: true, data: ratings })
  } catch (err) {
    console.error("[v1] Error fetching student ratings:", err.message)
    res.status(500).json({ error: "Failed to fetch ratings" })
  }
})

app.post("/api/student/challenges", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "Student") return res.status(403).json({ error: "Access denied" })
  try {
    const { issue, description, program } = req.body

    if (!issue || !description) {
      return res.status(400).json({ error: "Issue and description are required" })
    }

    console.log("[v1] Student submitting challenge:", req.user.id)
    const challengeReport = new Challenge({
      reporterId: req.user.id,
      reporterName: req.user.name,
      reporterType: "Student",
      issue,
      description,
      program: program || "",
      submittedAt: new Date(),
    })
    await challengeReport.save()
    console.log("[v1] Challenge submitted successfully")
    res.status(201).json({ success: true, msg: "Challenge report submitted successfully to PRL" })
  } catch (err) {
    console.error("[v1] Error submitting challenge:", err.message)
    res.status(500).json({ error: "Failed to submit challenge" })
  }
})

app.post("/api/student/lecturer-ratings", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "Student") return res.status(403).json({ error: "Access denied" })
  try {
    const { lecturerId, lecturerName, rating, feedback, program, module } = req.body

    if (!lecturerName || !rating) {
      return res.status(400).json({ error: "Lecturer name and rating are required" })
    }

    console.log("[v1] Student submitting lecturer rating:", req.user.id)
    const ratingReport = new Rating({
      studentId: req.user.id,
      studentName: req.user.name,
      lecturerId: lecturerId || "unknown",
      lecturerName,
      performanceRating: rating,
      comments: feedback || "",
      program: program || "",
      module: module || "",
      ratingType: "student-to-lecturer",
      submittedAt: new Date(),
    })
    await ratingReport.save()
    console.log("[v1] Lecturer rating submitted successfully")
    res.status(201).json({ success: true, msg: "Rating submitted successfully to PRL" })
  } catch (err) {
    console.error("[v1] Error submitting lecturer rating:", err.message)
    res.status(500).json({ error: "Failed to submit rating" })
  }
})

// Enhanced Lecturer Routes
app.post("/api/lecturer/monitoring", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "Lecturer") return res.status(403).json({ error: "Access denied" })
  try {
    const { studentBehavior, attendanceNotes, program } = req.body

    if (!studentBehavior || !attendanceNotes) {
      return res.status(400).json({ error: "Student behavior and attendance notes are required" })
    }

    console.log("[v1] Lecturer submitting monitoring report:", req.user.id)
    const monitoringReport = new Monitoring({
      lecturerId: req.user.id,
      lecturerName: req.user.name,
      studentBehavior,
      attendanceNotes,
      program: program || "",
      submittedAt: new Date(),
    })
    await monitoringReport.save()
    console.log("[v1] Monitoring report submitted successfully")
    res.status(201).json({ success: true, msg: "Monitoring report submitted successfully to PRL" })
  } catch (err) {
    console.error("[v1] Error submitting monitoring:", err.message)
    res.status(500).json({ error: "Failed to submit monitoring report" })
  }
})

app.post("/api/lecturer/ratings", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "Lecturer") return res.status(403).json({ error: "Access denied" })
  try {
    const { studentId, studentName, performanceRating, comments, program, module } = req.body

    if (!studentId || !studentName || !performanceRating) {
      return res.status(400).json({ error: "Student ID, name, and rating are required" })
    }

    console.log("[v1] Lecturer submitting student rating:", req.user.id)
    const rating = new Rating({
      studentId: String(studentId),
      studentName,
      lecturerId: req.user.id,
      lecturerName: req.user.name,
      performanceRating,
      comments: comments || "",
      program: program || "",
      module: module || "",
      ratingType: "lecturer-to-student",
      submittedAt: new Date(),
    })
    await rating.save()
    console.log("[v1] Student rating submitted successfully")
    res.status(201).json({ success: true, msg: "Rating submitted successfully to student" })
  } catch (err) {
    console.error("[v1] Error submitting rating:", err.message)
    res.status(500).json({ error: "Failed to submit rating" })
  }
})

app.post("/api/lecturer/challenges", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "Lecturer") return res.status(403).json({ error: "Access denied" })
  try {
    const { issue, description, program } = req.body

    if (!issue || !description) {
      return res.status(400).json({ error: "Issue and description are required" })
    }

    console.log("[v1] Lecturer submitting challenge:", req.user.id)
    const challengeReport = new Challenge({
      reporterId: req.user.id,
      reporterName: req.user.name,
      reporterType: "Lecturer",
      issue,
      description,
      program: program || "",
      submittedAt: new Date(),
    })
    await challengeReport.save()
    console.log("[v1] Challenge submitted successfully")
    res.status(201).json({ success: true, msg: "Challenge report submitted successfully to PRL" })
  } catch (err) {
    console.error("[v1] Error submitting challenge:", err.message)
    res.status(500).json({ error: "Failed to submit challenge" })
  }
})

app.post("/api/lecturer/weekly-reports", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "Lecturer") return res.status(403).json({ error: "Access denied" })
  try {
    const { reportData, week, program } = req.body

    if (!reportData || !week) {
      return res.status(400).json({ error: "Report data and week are required" })
    }

    console.log("[v1] Lecturer submitting weekly report:", req.user.id)
    const weeklyReport = new WeeklyReport({
      lecturerId: req.user.id,
      lecturerName: req.user.name,
      reportData,
      week,
      program: program || "",
      submittedAt: new Date(),
    })
    await weeklyReport.save()
    console.log("[v1] Weekly report submitted successfully")
    res.status(201).json({ success: true, msg: "Weekly report submitted successfully to PRL" })
  } catch (err) {
    console.error("[v1] Error submitting weekly report:", err.message)
    res.status(500).json({ error: "Failed to submit weekly report" })
  }
})

// Enhanced Principal Lecturer Routes
app.get("/api/principal-lecturer/reports", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "PRL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v1] PRL fetching all reports")
    const monitoring = await Monitoring.find().sort({ submittedAt: -1 })
    const challenges = await Challenge.find().sort({ submittedAt: -1 })
    const weeklyReports = await WeeklyReport.find().sort({ submittedAt: -1 })
    const studentRatings = await Rating.find({ ratingType: "student-to-lecturer" }).sort({ submittedAt: -1 })

    console.log(
      "[v1] Reports found - Monitoring:",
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
    console.error("[v1] Error fetching PRL reports:", err.message)
    res.status(500).json({ error: "Failed to fetch reports" })
  }
})

app.get("/api/principal-lecturer/comprehensive-reports", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "PRL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v1] PRL fetching comprehensive reports for group submission")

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

    console.log("[v1] Comprehensive reports compiled - Total:", totalReports)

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
    console.error("[v1] Error fetching comprehensive reports:", err.message)
    res.status(500).json({ error: "Failed to fetch comprehensive reports" })
  }
})

app.post("/api/principal-lecturer/academic-reports", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "PRL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v1] PRL saving academic reports")
    const reports = req.body.map((reportData) => ({
      ...reportData,
      principalLecturerId: req.user.id,
      submittedAt: new Date(),
    }))
    await AcademicReport.insertMany(reports)
    console.log("[v1] Academic reports saved:", reports.length)
    res.status(201).json({ success: true, msg: "Academic reports saved successfully" })
  } catch (err) {
    console.error("[v1] Error saving academic reports:", err.message)
    res.status(500).json({ error: "Failed to save academic reports" })
  }
})

app.post("/api/principal-lecturer/submit-group-reports", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "PRL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v1] PRL submitting comprehensive group reports to PL")

    const { academicReports, monitoring, challenges, weeklyReports, studentRatings, summary, program, semester } = req.body

    const groupReport = new GroupReport({
      principalLecturerId: req.user.id,
      principalLecturerName: req.user.name,
      reports: academicReports || [],
      monitoring: monitoring || [],
      challenges: challenges || [],
      weeklyReports: weeklyReports || [],
      studentRatings: studentRatings || [],
      summary: summary || {},
      program: program || "General",
      semester: semester || "Spring 2024",
      submittedAt: new Date(),
      submittedToProgramLeader: true,
    })

    await groupReport.save()
    console.log("[v1] Comprehensive group reports submitted successfully")
    res.json({ success: true, msg: "Comprehensive group reports submitted successfully to Program Leader" })
  } catch (err) {
    console.error("[v1] Error submitting group reports:", err.message)
    res.status(500).json({ error: "Failed to submit group reports" })
  }
})

// Enhanced Program Leader Routes
app.get("/api/program-leader/group-reports", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "PL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v1] PL fetching group reports")
    const groupReports = await GroupReport.find({ submittedToProgramLeader: true }).sort({ submittedAt: -1 })
    
    console.log("[v1] Found group reports:", groupReports.length)
    res.json({ success: true, data: groupReports })
  } catch (err) {
    console.error("[v1] Error fetching group reports:", err.message)
    res.status(500).json({ error: "Failed to fetch group reports" })
  }
})

app.post("/api/program-leader/timetables", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "PL") return res.status(403).json({ error: "Access denied" })
  try {
    const { program, year, timetable, semester } = req.body

    if (!program || !year || !timetable) {
      return res.status(400).json({ error: "Program, year, and timetable are required" })
    }

    const cleanedTimetable = timetable.map((session) => ({
      day: session.day || "",
      time: session.time || "",
      subject: session.subject && session.subject !== "" ? session.subject : "-",
      location: session.location || "",
      lecturer: session.lecturer && session.lecturer !== "" ? session.lecturer : "-",
      moduleCode: session.moduleCode || ""
    }))

    console.log("[v1] PL submitting timetable for:", program, year)
    console.log("[v1] Timetable sessions:", cleanedTimetable.length)

    // Deactivate old timetables for this program/year
    await Timetable.updateMany(
      { program, year, isActive: true },
      { isActive: false }
    )

    const newTimetable = new Timetable({
      program,
      year,
      timetable: cleanedTimetable,
      approvedAt: new Date(),
      isActive: true,
      approvedBy: req.user.name,
      semester: semester || "Spring 2024"
    })
    
    await newTimetable.save()
    console.log("[v1] Timetable created and activated successfully")

    // Notify students about the new timetable
    const studentsInProgram = await User.find({ 
      role: "Student", 
      program: program,
      year: year 
    })
    
    console.log(`[v1] Notifying ${studentsInProgram.length} students about new timetable`)

    res.status(201).json({ 
      success: true, 
      msg: "Timetable approved and made available to students", 
      data: newTimetable,
      notifiedStudents: studentsInProgram.length
    })
  } catch (err) {
    console.error("[v1] Error submitting timetable:", err.message)
    res.status(500).json({ error: "Failed to create timetable" })
  }
})

app.get("/api/program-leader/timetables", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "PL") return res.status(403).json({ error: "Access denied" })
  try {
    console.log("[v1] PL fetching timetables")
    const timetables = await Timetable.find().sort({ approvedAt: -1 })
    console.log("[v1] Found timetables:", timetables.length)
    res.json({ success: true, data: timetables })
  } catch (err) {
    console.error("[v1] Error fetching timetables:", err.message)
    res.status(500).json({ error: "Failed to fetch timetables" })
  }
})

app.get("/api/program-leader/active-timetables", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "PL") return res.status(403).json({ error: "Access denied" })
  try {
    const activeTimetables = await Timetable.find({ isActive: true }).sort({ program: 1, year: 1 })
    res.json({ success: true, data: activeTimetables })
  } catch (err) {
    console.error("[v1] Error fetching active timetables:", err.message)
    res.status(500).json({ error: "Failed to fetch active timetables" })
  }
})

app.get("/api/program-leader/students", authMiddleware, dbCheckMiddleware, async (req, res) => {
  if (req.user.role !== "PL") return res.status(403).json({ error: "Access denied" })
  try {
    const { program, year } = req.query
    let query = { role: "Student", isActive: true }
    
    if (program) query.program = program
    if (year) query.year = year
    
    const students = await User.find(query).select("-password")
    res.json({ success: true, data: students })
  } catch (err) {
    console.error("[v1] Error fetching students:", err.message)
    res.status(500).json({ error: "Failed to fetch students" })
  }
})

// Enhanced Health check endpoint
app.get("/api/health", async (req, res) => {
  const dbStatus = mongoose.connection.readyState;
  const dbStatusText = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  }[dbStatus] || 'unknown';

  res.json({ 
    success: true, 
    message: "Server is running", 
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    database: {
      status: dbStatusText,
      readyState: dbStatus,
      connected: dbStatus === 1
    },
    memory: process.memoryUsage(),
    uptime: process.uptime()
  })
})

// Database status endpoint
app.get("/api/db-status", (req, res) => {
  const dbStatus = mongoose.connection.readyState;
  const statusText = {
    0: 'disconnected',
    1: 'connected', 
    2: 'connecting',
    3: 'disconnecting'
  }[dbStatus] || 'unknown';

  res.json({
    status: statusText,
    readyState: dbStatus,
    connected: dbStatus === 1,
    host: mongoose.connection.host,
    name: mongoose.connection.name
  })
})

// Fixed 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Endpoint not found" })
})

// Global error handler
app.use((err, req, res, next) => {
  console.error("🚨 Global error handler:", err.message)
  res.status(500).json({ error: "Internal server error" })
})

const PORT = process.env.PORT || 5000

// Start server only if MongoDB connection is successful
mongoose.connection.once('open', () => {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`)
    console.log(`🌐 Client URL: ${process.env.CLIENT_URL || 'http://localhost:3000'}`)
    console.log(`📊 Database: ${process.env.MONGODB_DBNAME || 'Not specified'}`)
  })
})

module.exports = app
