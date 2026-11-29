import {z} from "zod";

const required = (label) =>
    z
        .string({error: `${label} is required`})
        .trim()
        .min(1, `${label} is required`);

const email = z
    .string({error: "Email is required"})
    .trim()
    .toLowerCase()
    .pipe(z.email("Please enter a valid email address"));

const objectId = z
    .string({error: "A valid id is required"})
    .regex(/^[0-9a-fA-F]{24}$/, "A valid id is required");

// ---------- auth ----------

// bcrypt only uses the first 72 bytes, so longer passwords add no security.
const password = z
    .string({error: "Password is required"})
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be at most 72 characters")
    .regex(/[A-Za-z]/, "Password must contain at least one letter")
    .regex(/\d/, "Password must contain at least one number");

export const registerSchema = z.object({
    name: required("Name")
        .pipe(z.string().min(2, "Name must be at least 2 characters"))
        .pipe(z.string().max(60, "Name must be at most 60 characters")),
    email,
    password,
});

export const loginSchema = z.object({
    email,
    // No strength rules at login: they would only leak the password policy.
    password: z
        .string({error: "Password is required"})
        .min(1, "Password is required")
        .max(128, "Password is too long"),
});

export const verifyEmailSchema = z.object({
    email,
    otp: z
        .string({error: "OTP is required"})
        .trim()
        .regex(/^\d{6}$/, "OTP must be a 6-digit code"),
});

// ---------- products ----------
// Product forms are sent as multipart/form-data, so numbers arrive as strings
// and are coerced. Price is at least Rs 1 because Razorpay's minimum is 100 paise.
const productFields = {
    name: required("Name").pipe(
        z.string().max(120, "Name must be at most 120 characters"),
    ),
    description: required("Description").pipe(
        z.string().max(2000, "Description must be at most 2000 characters"),
    ),
    price: z.coerce
        .number({error: "Price must be a number"})
        .min(1, "Price must be at least 1")
        .max(10_000_000, "Price is too large"),
    category: required("Category").pipe(
        z.string().max(60, "Category must be at most 60 characters"),
    ),
    stock: z.coerce
        .number({error: "Stock must be a number"})
        .int("Stock must be a whole number")
        .min(0, "Stock cannot be negative")
        .max(1_000_000, "Stock is too large"),
};

export const createProductSchema = z.object(productFields);
export const updateProductSchema = z.object(productFields).partial();

// ---------- orders and payments ----------
export const updateOrderStatusSchema = z.object({
    status: z.enum(["pending", "shipped", "cancelled", "delivered"], {
        error: "Invalid status",
    }),
});

const addressField = (label, max) =>
    required(label).pipe(
        z.string().max(max, `${label} must be at most ${max} characters`),
    );

export const createPaymentOrderSchema = z.object({
    items: z
        .array(
            z.object({
                _id: objectId,
                quantity: z
                    .number({error: "Quantity must be a number"})
                    .int("Quantity must be a whole number")
                    .min(1, "Quantity must be at least 1")
                    .max(99, "Quantity must be at most 99"),
            }),
            {error: "Cart items are required"},
        )
        .min(1, "Your cart is empty")
        .max(50, "Too many items in the cart"),
    address: z.object(
        {
            fullName: addressField("Full name", 100),
            street: addressField("Street", 200),
            city: addressField("City", 100),
            state: addressField("State", 100),
            postalCode: required("Postal code").pipe(
                z
                    .string()
                    .regex(/^[A-Za-z0-9\- ]{3,12}$/, "Postal code is invalid"),
            ),
            country: addressField("Country", 60),
        },
        {error: "Shipping address is required"},
    ),
});

export const verifyPaymentSchema = z.object({
    razorpay_order_id: required("Order id").pipe(z.string().max(100)),
    razorpay_payment_id: required("Payment id").pipe(z.string().max(100)),
    razorpay_signature: required("Signature").pipe(z.string().max(200)),
});
