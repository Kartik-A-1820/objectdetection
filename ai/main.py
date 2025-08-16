
from PIL import Image, ImageDraw, ImageFont
from ultralytics import YOLO
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from io import BytesIO

import time, threading, os, uuid, uvicorn

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.staticfiles import StaticFiles

app = FastAPI(name="Object Detection API")

os.makedirs("temp", exist_ok=True)
app.mount("/tmp", StaticFiles(directory="temp"), name="tmp")

class boxesStructure(BaseModel):
    x1 : float
    y1 : float
    x2 : float
    y2 : float

class finalResponse(BaseModel):
    boxes: list[boxesStructure]
    labels: list[int]
    scores: list[float]
    names : dict
    orig_img_path: str
    annotated_img_path: str



app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

model = YOLO("yolov8n.pt")

@app.get("/")
async def health_check():
    return {"status": "OK"}


def _delete_after_delay(paths, delay_seconds=30):
    def _worker(files):
        time.sleep(delay_seconds)
        for p in files:
            if os.path.exists(p):
                try:
                    os.remove(p)
                    print(f"Removed file: {p}")
                except Exception as e:
                    print(f"Error removing file {p}: {e}")

    threading.Thread(target=_worker, args=(list(paths),), daemon=True).start()

def _save_pil_image(image: Image):
    img_id = str(uuid.uuid4())
    img_path = f"temp/{img_id}.jpg"
    os.makedirs("temp", exist_ok=True)
    image.save(img_path)
    return img_path

def _extract_results(out): 
    names = out.names
    boxes = out.boxes.xyxy.cpu().numpy().tolist()
    labels = out.boxes.cls.cpu().numpy().tolist()
    labels = list(map(int, labels))
    scores = out.boxes.conf.cpu().numpy().tolist()
    
    return names, boxes, labels, scores

def _annotate_image(
    img, names, boxes, labels, scores, score_thr: float=0.5, box_width: int = 3):
    W, H = img.size
    draw = ImageDraw.Draw(img)

    font = ImageFont.load_default()

    def get_name(lbl):
        return names.get(lbl, str(lbl))
        
    palette = [
        (255, 69, 0), (0, 153, 255), (50, 205, 50), (255, 215, 0),
        (186, 85, 211), (255, 140, 0), (0, 206, 209), (255, 99, 132),
        (54, 162, 235), (75, 192, 192), (153, 102, 255), (255, 159, 64)
    ]

    for (box, lbl, sc) in zip(boxes, labels, scores):
        if sc < score_thr:
            continue
        x1, y1, x2, y2 = map(int, box)
        color = palette[int(lbl % len(palette))]
        draw.rectangle([x1, y1, x2, y2], outline=color, width=box_width)

        text = f"{get_name(lbl)} {sc:.2f}"
        tb = draw.textbbox((0, 0), text, font=font)
        tw, th = tb[2] - tb[0], tb[3] - tb[1]
        pad = 2
        ty = y1 - th - 2*pad if y1 - th - 2*pad >= 0 else y1 + 1
        draw.rectangle([x1, ty, x1 + tw + 2*pad, ty + th + 2*pad], fill=color)
        draw.text((x1 + pad, ty + pad), text, fill=(0, 0, 0), font=font)

    return img

@app.post("/detect")
async def predict(file: UploadFile = File(...), threshold: float = 0.5):
    try:
        data = await file.read()
        image = Image.open(BytesIO(data)).convert("RGB")
        original_img_path = _save_pil_image(image)

        out = model.predict(image, verbose=False)[0]
        names, boxes, labels, scores = _extract_results(out)
        if len(boxes) == 0:
            _delete_after_delay(paths=[original_img_path], delay_seconds=10)
            return HTTPException(status_code=400, detail="No objects detected in the image.")

        annotated_image = _annotate_image(img=image, names=names, boxes=boxes, labels=labels, scores=scores, score_thr=threshold)

        annotated_img_path = _save_pil_image(annotated_image)

        boxes_list = [boxesStructure(x1=box[0], y1=box[1], x2=box[2], y2=box[3]) for box in boxes]

        _delete_after_delay(paths=[original_img_path, annotated_img_path], delay_seconds=300)

        response = finalResponse(
            boxes=boxes_list,
            labels=labels,
            scores=scores,
            names=names,
            orig_img_path=str(original_img_path), 
            annotated_img_path=str(annotated_img_path),
        )
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    uvicorn.run(app=app ,host="0.0.0.0", port=8000)


