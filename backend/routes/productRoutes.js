import express from "express";
import multer from "multer";
import {protect} from "../middleware/authMiddleware.js";
import {admin} from "../middleware/adminMiddleware.js";
import {validate, validateObjectId} from "../middleware/validate.js";
import {
    createProductSchema,
    updateProductSchema,
} from "../validators/schemas.js";
import {
    getProducts,
    getAllProductsAdmin,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct,
} from "../controllers/productController.js";

// Serverless deployments have no durable project filesystem. Keep the image in
// memory only while it is being streamed to Cloudinary by the controller.
// Size and type limits stop oversized or non-image uploads early.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {fileSize: 5 * 1024 * 1024, files: 1},
    fileFilter: (req, file, cb) => {
        if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
            return cb(null, true);
        }
        cb(
            Object.assign(
                new Error("Only JPEG, PNG, WebP or GIF images are allowed"),
                {
                    status: 400,
                    expose: true,
                },
            ),
        );
    },
});
const routes = express.Router();

routes.param("id", validateObjectId);

routes
    .route("/")
    .get(getProducts)
    .post(
        protect,
        admin,
        upload.single("image"),
        validate(createProductSchema),
        createProduct,
    );

// Admin view: includes inactive (out-of-stock) products. Must come before "/:id".
routes.get("/admin/all", protect, admin, getAllProductsAdmin);

routes
    .route("/:id")
    .get(getProductById)
    .put(
        protect,
        admin,
        upload.single("image"),
        validate(updateProductSchema),
        updateProduct,
    )
    .delete(protect, admin, deleteProduct);

export default routes;
