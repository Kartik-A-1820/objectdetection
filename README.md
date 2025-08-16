# Object Detection API

This project is an object detection API that uses YOLOv8.

## How to run using Docker

1.  Make sure you have Docker and Docker Compose installed.

2.  Clone the repository:
    ```bash
    git clone https://github.com/Kartik-A-1820/objectdetection.git
    ```

3.  Navigate to the project directory:
    ```bash
    cd objectdetection
    ```

4.  Build the Docker images:
    ```bash
    docker-compose build
    ```

5.  Run the Docker containers:
    ```bash
    docker-compose up
    ```

6.  The backend API will be available at `http://localhost:8000`.
7.  The frontend UI will be available at `http://localhost:8050`.

### Testing the backend

The backend API provides an interactive documentation page where you can test the detection endpoint.
Once the containers are up and running, you can access it at `http://localhost:8000/docs`.

### Downloading Results

From the frontend webpage, you can download the original image, the annotated image, and the annotations in JSON format by clicking the respective download buttons.

## References

-   **FastAPI:** [https://fastapi.tiangolo.com/#example](https://fastapi.tiangolo.com/#example)
-   **Pillow (for image annotation):** [https://pillow.readthedocs.io/en/stable/reference/ImageDraw.html](https://pillow.readthedocs.io/en/stable/reference/ImageDraw.html)
-   **Frontend (HTML, CSS, JS):** The frontend code was written with the help of ChatGPT.
-   **YOLOv8 Usage Examples:** [https://docs.ultralytics.com/models/yolov8/#yolov8-usage-examples](https://docs.ultralytics.com/models/yolov8/#yolov8-usage-examples)
