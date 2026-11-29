import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";
import connectDB from "./config/db.js";
import dotenv from "dotenv";
import path from "path";
import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import {csrfGuard} from "./middleware/csrfGuard.js";

dotenv.config();
connectDB();

const app = express();
const PORT = Number(process.env.PORT);

if (!process.env.VERCEL && (!Number.isInteger(PORT) || PORT <= 0)) {
    throw new Error("PORT must be set to a valid port number in backend/.env");
}

//middlewares
app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'", "https://checkout.razorpay.com"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                imgSrc: ["'self'", "data:", "https:"],
                frameSrc: ["https://checkout.razorpay.com"],
            },
        },
    }),
);
app.use(
    cors({
        origin: process.env.FRONTEND_URL,
        credentials: true,
    }),
);
app.use(express.json({limit: "1mb"}));
app.use(express.urlencoded({extended: true}));
app.use(cookieParser());
// Every state-changing /api request must carry X-Requested-With (see csrfGuard).
app.use("/api", csrfGuard);

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 300, // max 300 requests per 15 minutes
    standardHeaders: "draft-8", //
    legacyHeaders: false,
});
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 20, // max 20 requests per 15 minutes
    standardHeaders: "draft-8",
    legacyHeaders: false,
});

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter);

//routes
app.get("/health", (req, res) => {
    res.send("Backend is working Properly");
});

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/analytics", analyticsRoutes);

// Serve static files from the frontend build directory
if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(process.cwd(), "..", "frontend", "dist");
    app.use(express.static(distPath));

    app.get(/.*/, (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
    });
}

// 404
app.use((req, res) => {
    res.status(404).json({message: "Route not found"});
});

// global error handler
app.use((err, req, res, next) => {
    // Upload limit errors from multer are the client's fault, not a crash.
    if (err.name === "MulterError") {
        const message =
            err.code === "LIMIT_FILE_SIZE"
                ? "Image must be 5MB or smaller"
                : "Invalid file upload";
        return res.status(400).json({message});
    }

    // Body-parser messages include raw input details; send fixed text instead.
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({message: "Invalid JSON in request body"});
    }
    if (err.type === "entity.too.large") {
        return res.status(413).json({message: "Request body is too large"});
    }

    const status = err.status || err.statusCode || 500;

    // Client errors (bad JSON, rejected upload type) carry a safe message.
    if (status < 500 && err.expose) {
        return res.status(status).json({message: err.message});
    }

    console.error(err);
    // Never send internal error text to clients in production.
    const message =
        process.env.NODE_ENV === "production"
            ? "Internal Server Error"
            : err.message || "Internal Server Error";
    res.status(status < 500 ? status : 500).json({message});
});

if (!process.env.VERCEL) {
    app.listen(PORT, () => {
        console.log(`Server listening on port ${PORT}`);
    });
}

export default app;
