import express from "express";
import {protect} from "../middleware/authMiddleware.js";
import {admin} from "../middleware/adminMiddleware.js";
import {validate} from "../middleware/validate.js";
import {
    registerSchema,
    loginSchema,
    verifyEmailSchema,
} from "../validators/schemas.js";
import {
    registerUser,
    loginUser,
    verifyEmail,
    logoutUser,
    getMe,
    getUsers,
} from "../controllers/authController.js";

const routes = express.Router();

routes.post("/register", validate(registerSchema), registerUser);
routes.post("/login", validate(loginSchema), loginUser);
routes.post("/verify-email", validate(verifyEmailSchema), verifyEmail);
routes.post("/logout", logoutUser);
routes.get("/me", protect, getMe);
routes.get("/users", protect, admin, getUsers);

export default routes;
