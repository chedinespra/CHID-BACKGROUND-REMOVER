
const express = require("express");
const multer = require("multer");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

const ROOT = __dirname;
const UPLOAD_DIR = path.join(ROOT, "uploads");
const OUTPUT_DIR = path.join(ROOT, "output");
const PYTHON_SCRIPT = path.join(ROOT, "python", "remove_bg.py");

for (const dir of [UPLOAD_DIR, OUTPUT_DIR]) {
    fs.mkdirSync(dir, { recursive: true });
}

app.use(cors());
app.use(express.static(path.join(ROOT, "public")));

const storage = multer.diskStorage({
    destination: (_, __, cb) => cb(null, UPLOAD_DIR),
    filename: (_, file, cb) => {
        cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase());
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_, file, cb) => {
        const allowed = ["image/jpeg", "image/png", "image/webp"];
        cb(allowed.includes(file.mimetype) ? null : new Error("Only JPG, PNG and WEBP images are allowed."), allowed.includes(file.mimetype));
    }
});

app.get("/health", (_, res) => {
    res.json({ status: "ok", app: "CHID BACKGROUND REMOVER" });
});

app.post("/api/remove-background", upload.single("image"), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "Please upload an image." });
    }

    const background = req.body.background;
    if (!["transparent", "white"].includes(background)) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: "Invalid background option." });
    }

    const id = crypto.randomUUID();
    const extension = background === "white" ? ".jpg" : ".png";
    const outputName = id + extension;
    const outputPath = path.join(OUTPUT_DIR, outputName);

    const python = process.env.PYTHON_PATH || "python";
    const child = spawn(python, [
        PYTHON_SCRIPT,
        req.file.path,
        outputPath,
        background
    ]);

    let errorOutput = "";
    child.stderr.on("data", data => errorOutput += data.toString());

    child.on("error", () => {
        fs.unlink(req.file.path, () => {});
        return res.status(500).json({ error: "Could not start Python. Check your installation." });
    });

    child.on("close", code => {
        fs.unlink(req.file.path, () => {});

        if (code !== 0 || !fs.existsSync(outputPath)) {
            console.error(errorOutput);
            return res.status(500).json({ error: "Background removal failed. Please try another image." });
        }

        res.json({
            success: true,
            filename: outputName,
            downloadUrl: `/api/download/${outputName}`,
            background
        });
    });
});

app.get("/api/download/:filename", (req, res) => {
    const filename = path.basename(req.params.filename);

    if (!/^[a-f0-9-]+\.(png|jpg)$/.test(filename)) {
        return res.status(400).json({ error: "Invalid filename." });
    }

    const filePath = path.join(OUTPUT_DIR, filename);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: "File not found." });
    }

    res.download(filePath);
});

app.use((err, req, res, next) => {
    console.error(err.message);
    res.status(err instanceof multer.MulterError ? 400 : 400).json({
        error: err.message || "Something went wrong."
    });
});

app.listen(PORT, "0.0.0.0", () => {
    console.log(`CHID BACKGROUND REMOVER running on http://localhost:${PORT}`);
});
