import express from "express";
import {
    getOrderByUserId,
    getAllOrders,
    updateOrderStatus,
} from "../controllers/orderController.js";
import {protect} from "../middleware/authMiddleware.js";
import {admin} from "../middleware/adminMiddleware.js";
import {validate, validateObjectId} from "../middleware/validate.js";
import {updateOrderStatusSchema} from "../validators/schemas.js";

const router = express.Router();

router.param("id", validateObjectId);

router.route("/").get(protect, admin, getAllOrders);
router
    .route("/:id/status")
    .put(protect, admin, validate(updateOrderStatusSchema), updateOrderStatus);
router.get("/myorders", protect, getOrderByUserId);

export default router;
