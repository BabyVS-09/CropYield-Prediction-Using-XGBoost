# 🌾 CropYield AI – Crop Yield Prediction Using XGBoost

An intelligent agricultural prediction platform designed to help farmers, researchers, and agricultural professionals estimate crop yield using machine learning, agricultural datasets, and image-based crop analysis.

## 📌 Project Overview

CropYield AI is a smart agriculture platform that combines machine learning and image processing to support crop-related decision-making. The system analyzes agricultural data such as soil properties, rainfall, temperature, humidity, and historical crop yield to estimate expected production.

It also provides image-based crop identification and crop health analysis to make agricultural information more accessible.

The main objective is to develop a practical and user-friendly platform that supports data-driven agricultural planning.

## 🎯 Objectives

- Predict crop yield using an XGBoost-based prediction framework.
- Analyze agricultural datasets and identify important parameters.
- Support multiple crop types.
- Provide image-based crop identification.
- Detect crop health conditions and possible diseases.
- Generate agricultural insights and prediction reports.
- Provide an interactive dashboard for understanding prediction results.

## ✨ Key Features

### 1. Crop Yield Prediction
- Predict crop yield using agricultural input parameters.
- Analyze soil and environmental conditions.
- Use historical yield information for prediction.
- Display prediction results through an interactive interface.

### 2. Dataset Upload and Analysis
- Upload agricultural datasets in CSV format.
- Automatically identify relevant dataset columns.
- Clean and preprocess uploaded data.
- Analyze missing values and dataset quality.

### 3. Image-Based Crop Identification
- Upload crop images for identification.
- Use trained machine learning models for image analysis.
- Support multiple crop categories.

### 4. Crop Health and Disease Detection
- Analyze uploaded crop images.
- Identify possible crop health issues.
- Display relevant analysis results.

### 5. Agricultural Insights
- Provide useful information based on agricultural data.
- Display feature importance.
- Compare datasets and model performance.
- Generate prediction summaries and reports.

## 🛠️ Technologies Used

| Category | Technologies |
|---|---|
| Frontend | React, TypeScript |
| Build Tool | Vite |
| Backend | Node.js, Express |
| Machine Learning | XGBoost-based prediction framework |
| Image Analysis | TensorFlow.js |
| Data Processing | PapaParse |
| Styling | CSS |
| Development Tools | Visual Studio Code, Git, GitHub |

## 🏗️ Project Architecture

The project follows a modular architecture:

1. **User Interface:** Allows users to upload datasets, submit crop images, and view prediction results.
2. **Data Processing:** Handles dataset validation, column detection, cleaning, and preprocessing.
3. **Prediction Engine:** Processes agricultural parameters and estimates crop yield.
4. **Image Analysis Module:** Performs crop identification and crop health analysis using trained models.
5. **Insights Module:** Generates analytical information, feature importance, and reports.
6. **Backend Server:** Handles application requests and supports communication between the frontend and backend.

## 📊 Agricultural Parameters

The yield prediction module can work with agricultural parameters such as:

- Crop Type
- Soil Type
- Soil pH
- Nitrogen (N)
- Phosphorus (P)
- Potassium (K)
- Rainfall
- Temperature
- Humidity
- Historical Yield

## 🚀 Installation and Setup

### Prerequisites

Install the following before running the project:

- Node.js
- npm
- Git
- Visual Studio Code (recommended)

### Step 1: Clone the Repository

```bash
git clone https://github.com/BabyVS-09/CropYield-Prediction-Using-XGBoost.git
```

### Step 2: Navigate to the Project Folder

```bash
cd CropYield-Prediction-Using-XGBoost
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Start the Development Server

```bash
npm run dev
```

### Step 5: Open the Application

Open the local URL displayed in your terminal. The development server is configured to run on port 3000.

```text
http://localhost:3000
```

## 📁 Project Structure

```text
CropYield-Prediction-Using-XGBoost/
│
├── public/
│   ├── models/
│   │   ├── crop-health/
│   │   ├── crop-identification/
│   │   └── disease-detection/
│   └── images/
│
├── src/
│   ├── assets/
│   │   └── images/
│   │
│   ├── components/
│   │   ├── AboutTab.tsx
│   │   ├── AnalysisTab.tsx
│   │   ├── DatasetComparisonTab.tsx
│   │   ├── FeatureImportanceTab.tsx
│   │   ├── Header.tsx
│   │   ├── HomeTab.tsx
│   │   ├── ModelPerformanceTab.tsx
│   │   ├── PredictionTab.tsx
│   │   ├── ReportModal.tsx
│   │   ├── Sidebar.tsx
│   │   └── UploadTab.tsx
│   │
│   ├── data/
│   │   └── sampleDatasets.ts
│   │
│   ├── services/
│   │   ├── agriculturalInsights.ts
│   │   ├── columnDetector.ts
│   │   ├── dataCleaner.ts
│   │   └── xgboostEngine.ts
│   │
│   ├── types/
│   │   └── dataset.ts
│   │
│   ├── App.tsx
│   └── index.css
│
├── server.ts
├── package.json
├── package-lock.json
├── vite.config.ts
├── index.html
└── README.md
```

*Note: This is a simplified overview of the main project files.*

## 🔬 Working Methodology

1. Collect agricultural datasets containing soil, weather, and historical yield information.
2. Upload the dataset through the application.
3. Identify relevant columns and preprocess the data.
4. Provide agricultural parameters for yield prediction.
5. Process the input using the prediction engine.
6. Display the estimated crop yield and analytical results.
7. Upload crop images for image-based identification and health analysis.
8. Generate insights and reports based on the analysis.

## 🌱 Applications

- Smart agriculture
- Crop production planning
- Agricultural data analysis
- Crop health monitoring
- Precision farming research
- Agricultural education and research

## 🔮 Future Enhancements

- Integration with real-time weather information.
- Support for additional crops and regional agricultural datasets.
- Improved prediction accuracy using larger and more diverse datasets.
- Multilingual support for farmers.
- Offline prediction capabilities.
- Integration with IoT-based agricultural monitoring systems.
- Deployment as a publicly accessible web application.

## 👨‍💻 Developer

**Baby V S**

Computer Science and Design  
Atria Institute of Technology, Bengaluru

GitHub: https://github.com/BabyVS-09

LinkedIn: https://www.linkedin.com/in/baby-v-s

## 📜 License

This project is developed for academic and educational purposes. Licensing and reuse permissions should be confirmed before redistribution.

---

**CropYield AI – Using Machine Learning to Support Smarter Agriculture.** 🌾
