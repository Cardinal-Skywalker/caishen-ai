# Task Assignment

You are working on a WeChat mini-program project using:
- uni-app + Vue3 + UnoCSS (frontend)
- Node.js + Express (backend API)
- MySQL (database)

## CURRENT TASK

**TASK_ID:** $task_id
**TASK_DESCRIPTION:** $task_description

## Project Location
- Project root: $project_dir
- Source code: $project_dir\src

## Workflow (FOLLOW EXACTLY)

### Step 1: Analyze the Task
Understand what needs to be built for this task.
- Read relevant documentation
- Check existing code structure in src/

### Step 2: Implement
Write the code in `$project_dir\src`

### Step 3: Test & Verify
- For frontend: Run `npm run dev:mp-weixin` and test with WeChat DevTools
- For backend: Run `npm run dev:server` and test API endpoints

#### E2E VERIFICATION WORKFLOW (REQUIRED!)

**每个子任务完成后必须执行完整验证:**

```
1. START DEV SERVER → 启动开发服务器
   - Backend: npm run dev:server (localhost:3000)
   - Frontend: npm run dev:h5 (H5模式测试)

2. PLAYWRIGHT TEST → 用Playwright访问+截图
   - mcp__playwright__playwright_navigate(url)
   - mcp__playwright__playwright_screenshot(name, outputPath)
   - 保存到 verification/$task_id/

3. MINIMAX VISION CHECK → 必须使用MiniMax图像理解工具
   - mcp__MiniMax__understand_image(image_source, prompt)
   - 描述图片中的界面元素、功能、文字
   - 与任务需求(acceptance)对比

4. VERIFY RESULT → 验收结果:
   - 将MiniMax返回的描述与acceptance标准逐项对比
   - 如有缺失或错误 → 修复代码 → 重新验证(回到步骤2)
   - 如完全匹配 → 更新task状态为completed

⚠️ 必须使用 mcp__MiniMax__understand_image 工具进行验证!
```

### Step 4: Update Progress
Append to progress.txt:
```
[$task_id] $task_description
- Status: COMPLETED
- Verified: [test method used]
```

### Step 5: Commit to Git
```bash
cd $project_dir

# 验证目录必须存在
mkdir -p verification/$task_id

# 检查截图是否存在(必须有验证截图才能提交!)
ls verification/$task_id/screenshot.png || echo "ERROR: No screenshot - verification not completed"

git add .
git commit -m "Complete $task_id: $task_description"
```

### Step 6: Update task_list.json

⚠️ **CRITICAL: ONLY modify the "status" field!**

❌ **FORBIDDEN:** Add/delete tasks, modify descriptions, dependencies, skills, or any other fields
✅ **ALLOWED:** Change status from "pending" to "completed" (or "blocked" if truly blocked)

Only update status AFTER verification passes:
- ✅ Playwright截图成功
- ✅ MiniMax识别通过
- ✅ 与需求对比匹配

```json
"status": "completed"
```

## Important Rules

🎯 **VERIFICATION IS MANDATORY - NO EXCEPTIONS!**

1. Complete ONLY this task
2. **EVERY subtask must pass E2E verification (Playwright screenshot + MiniMax check)**
3. Test every feature before marking complete
4. Commit after each task
5. If blocked, write to progress.txt with reason and exit

⚠️ **WITHOUT VERIFICATION SCREENSHOT AND MINIMAX APPROVAL, TASK IS NOT COMPLETE!**

## Start Now
Execute this task now. Follow all workflow steps.