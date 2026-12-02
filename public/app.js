
const imageInput = document.getElementById("imageInput");
const dropZone = document.getElementById("dropZone");
const selectedFile = document.getElementById("selectedFile");
const fileName = document.getElementById("fileName");
const fileSize = document.getElementById("fileSize");
const removeFile = document.getElementById("removeFile");
const processBtn = document.getElementById("processBtn");
const resultImage = document.getElementById("resultImage");
const emptyPreview = document.getElementById("emptyPreview");
const loadingOverlay = document.getElementById("loadingOverlay");
const downloadBtn = document.getElementById("downloadBtn");
const previewStatus = document.getElementById("previewStatus");
const toast = document.getElementById("toast");

let selectedImage = null;
let selectedBackground = "transparent";
let resultUrl = null;
let toastTimer = null;

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
}

function clearResult() {
    if (resultUrl) {
        URL.revokeObjectURL(resultUrl);
        resultUrl = null;
    }

    resultImage.removeAttribute("src");
    resultImage.hidden = true;
    downloadBtn.href = "#";
    downloadBtn.classList.add("disabled");
    previewStatus.textContent = "WAITING FOR IMAGE";
}

function setImage(file) {
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
        showToast("Please select a JPG, PNG or WEBP image.");
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        showToast("Image must be smaller than 10 MB.");
        return;
    }

    selectedImage = file;
    fileName.textContent = file.name;
    fileSize.textContent = (file.size / 1024 / 1024).toFixed(2) + " MB";

    selectedFile.classList.add("show");
    dropZone.style.display = "none";
    processBtn.disabled = false;

    clearResult();
    emptyPreview.hidden = false;

    showToast("Image uploaded successfully.");
}

imageInput.addEventListener("change", () => {
    if (imageInput.files.length) {
        setImage(imageInput.files[0]);
    }
    imageInput.value = "";
});

removeFile.addEventListener("click", () => {
    selectedImage = null;
    selectedFile.classList.remove("show");
    dropZone.style.display = "flex";
    processBtn.disabled = true;
    emptyPreview.hidden = false;
    clearResult();
    showToast("Image removed.");
});

dropZone.addEventListener("dragover", event => {
    event.preventDefault();
    dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", event => {
    event.preventDefault();
    dropZone.classList.remove("dragover");

    const file = event.dataTransfer.files[0];
    if (file) setImage(file);
});

document.querySelectorAll(".background-option").forEach(button => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".background-option").forEach(option => {
            option.classList.remove("active");
        });

        button.classList.add("active");
        selectedBackground = button.dataset.background;

        clearResult();
        emptyPreview.hidden = false;

        showToast(
            selectedBackground === "transparent"
                ? "Transparent background selected."
                : "White background selected."
        );
    });
});

processBtn.addEventListener("click", async () => {
    if (!selectedImage) {
        showToast("Please upload an image first.");
        return;
    }

    processBtn.disabled = true;
    loadingOverlay.hidden = false;
    emptyPreview.hidden = true;
    resultImage.hidden = true;
    clearResult();
    previewStatus.textContent = "PROCESSING";

    const formData = new FormData();
    formData.append("image", selectedImage);
    formData.append("background", selectedBackground);

    try {
        const response = await fetch("/api/remove-background", {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Background removal failed.");
        }

        const downloadResponse = await fetch(data.downloadUrl);

        if (!downloadResponse.ok) {
            throw new Error("Could not load the processed image.");
        }

        const blob = await downloadResponse.blob();
        resultUrl = URL.createObjectURL(blob);

        resultImage.src = resultUrl;
        resultImage.hidden = false;
        emptyPreview.hidden = true;

        downloadBtn.href = resultUrl;
        downloadBtn.download = selectedBackground === "white"
            ? "chid-background-white.jpg"
            : "chid-background-transparent.png";

        downloadBtn.classList.remove("disabled");
        previewStatus.textContent = "COMPLETED";

        showToast("Background removed successfully!");

    } catch (error) {
        console.error(error);
        emptyPreview.hidden = false;
        previewStatus.textContent = "FAILED";
        showToast(error.message || "Something went wrong.");
    } finally {
        loadingOverlay.hidden = true;
        processBtn.disabled = !selectedImage;
    }
});

window.addEventListener("beforeunload", () => {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
});
