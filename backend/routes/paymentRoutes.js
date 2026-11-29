import express from "express";
import {protect} from "../middleware/authMiddleware.js";
import {validate} from "../middleware/validate.js";
import {
    createPaymentOrderSchema,
    verifyPaymentSchema,
} from "../validators/schemas.js";
import {createOrder, processPayment} from "../controllers/paymentController.js";

const router = express.Router();

router.post("/order", protect, validate(createPaymentOrderSchema), createOrder);
router.post("/verify", protect, validate(verifyPaymentSchema), processPayment);

export default router;
