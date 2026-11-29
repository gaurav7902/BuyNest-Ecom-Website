import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: true,
        },
        role: {
            type: String,
            enum: ["user", "admin"],
            default: "user",
        },
        verified: {
            type: Boolean,
            default: false,
        },
        // Email verification OTP. Only a keyed hash is stored, never the code.
        otpHash: {
            type: String,
        },
        otpExpires: {
            type: Date,
        },
        otpAttempts: {
            type: Number,
            default: 0,
        },
    },
    {
        timestamps: true,
    },
);

export default mongoose.model("User", userSchema);
