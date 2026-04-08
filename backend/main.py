import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

app = FastAPI(title="Darukaa Earth API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Prefix your API routes
@app.get("/api/")
def read_root():
    return {"message": "Welcome to Darukaa.Earth API"}

# Path to the compiled React frontend dist folder
frontend_dist = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))

# Serve the static files from the build if the folder exists
if os.path.exists(frontend_dist):
    app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dist, "assets")), name="assets")
    
    # Catch-all route to serve the React index.html for SPA routing
    @app.get("/{path_name:path}")
    async def catch_all(path_name: str):
        # Exclude /api routes from being caught by the React router
        if path_name.startswith("api/"):
            return {"error": "Not Found"}
            
        file_path = os.path.join(frontend_dist, path_name)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
            
        return FileResponse(os.path.join(frontend_dist, "index.html"))

