# Initialization Task

You are initializing a new WeChat mini-program project.

## Project Tech Stack
- **Frontend**: uni-app + Vue3 + UnoCSS
- **Backend**: Node.js + Express API
- **Database**: MySQL

## Project Location
- Root: $project_dir
- Source: $project_dir\src

## Tasks to Complete

### 1. Create Project Structure
Create the following directories:
```
$project_dir/
├── src/                    # Source code
│   ├── frontend/          # uni-app frontend
│   │   ├── pages/
│   │   ├── components/
│   │   ├── stores/
│   │   ├── uni.scss
│   │   └── package.json
│   └── backend/          # Node.js backend
│       ├── routes/
│       ├── controllers/
│       ├── models/
│       ├── services/
│       └── package.json
├── verification/          # Test screenshots
└── database/
    └── schema.sql       # MySQL schema
```

### 2. Initialize Frontend (uni-app)
```bash
cd $project_dir/src/frontend
npm create uni-app@latest . -- --template vue3
# Configure UnoCSS in uni-app
```

### 3. Initialize Backend (Node.js)
```bash
cd $project_dir/src/backend
npm init -y
npm install express cors mysql2 dotenv
npm install -D nodemon typescript @types/node
```

### 4. Create Basic Files
- Create pages/index/index.vue
- Create server.js with basic Express setup
- Create database/schema.sql

### 5. Verify
- Test frontend builds
- Test backend starts
- Take initialization screenshots

### 6. Commit
```bash
git add .
git commit -m "Initialize project structure"
```

### 7. Update task_list.json
Mark this task as "completed"

## Start Now