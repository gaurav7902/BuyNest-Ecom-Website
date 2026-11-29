import mongoose from "mongoose";

// Validates req.body against a Zod schema. On success req.body is replaced with
// the parsed result: unknown fields are stripped, strings are trimmed, numbers
// from multipart forms are coerced. Controllers only ever see clean data.
export const validate = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});

    if (!result.success) {
        const errors = result.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
        }));
        return res.status(400).json({message: errors[0].message, errors});
    }

    req.body = result.data;
    next();
};

// Use with router.param("id", validateObjectId) so a malformed id returns 400
// instead of a Mongoose CastError (500).
export const validateObjectId = (req, res, next, value) => {
    if (!mongoose.isValidObjectId(value)) {
        return res.status(400).json({message: "Invalid id"});
    }
    next();
};
