<template>
  <div class="detail-page">
    <!-- Header -->
    <div class="detail-header">
      <div class="back-btn" @click="goBack">
        <span class="arrow">←</span>
        <span class="back-text">返回</span>
      </div>
      <h2 class="title">日记详情</h2>
      <div class="header-right"></div>
    </div>

    <!-- Content Body -->
    <div class="detail-body">
      <!-- Date and Weather -->
      <div class="meta-row">
        <span class="diary-date">{{ diaryData.date }}</span>
        <span class="weather">{{ diaryData.weather }} ☀️</span>
      </div>

      <!-- Title -->
      <h3 class="diary-title">{{ diaryData.title }}</h3>

      <!-- Content -->
      <div class="diary-content">
        {{ diaryData.content }}
      </div>

      <!-- Images -->
      <div v-if="diaryData.images && diaryData.images.length > 0" class="diary-images">
        <img
          v-for="(img, index) in diaryData.images"
          :key="index"
          :src="img"
          class="diary-img"
        />
      </div>

      <!-- Stats -->
      <div class="stats-row">
        <span class="stat-likes">❤️ {{ diaryData.likes }}</span>
        <span class="stat-comments">💬 {{ diaryData.comments }}</span>
        <span class="stat-views">👁️ {{ diaryData.views }}</span>
      </div>
    </div>

    <!-- Interaction Bar -->
    <div class="interaction-bar">
      <!-- Like Button -->
      <div class="action-btn" :class="{ liked: isLiked }" @click="handleLike">
        <span class="action-icon">{{ isLiked ? '❤️' : '🤍' }}</span>
        <span class="action-text">{{ isLiked ? '已赞 +5' : '点赞' }}</span>
      </div>

      <!-- Comment Input -->
      <div class="comment-input-area">
        <input
          type="text"
          v-model="commentText"
          placeholder="说点什么..."
          class="comment-input"
          @keyup.enter="handleComment"
        />
        <button class="comment-send" @click="handleComment" :disabled="!commentText.trim()">
          发送
        </button>
      </div>

      <!-- Collect Button -->
      <div class="action-btn" :class="{ collected: isCollected }" @click="handleCollect">
        <span class="action-icon">{{ isCollected ? '⭐' : '☆' }}</span>
        <span class="action-text">{{ isCollected ? '已收藏' : '收藏' }}</span>
      </div>
    </div>

    <!-- Comment List -->
    <div v-if="comments.length > 0" class="comments-section">
      <h4 class="section-title">评论 ({{ comments.length }})</h4>
      <div v-for="comment in comments" :key="comment.id" class="comment-item">
        <span class="comment-avatar">{{ comment.avatar }}</span>
        <div class="comment-content">
          <span class="comment-author">{{ comment.author }}</span>
          <span class="comment-text">{{ comment.text }}</span>
          <span class="comment-time">{{ comment.time }}</span>
        </div>
      </div>
    </div>

    <!-- Related Links -->
    <div class="related-links">
      <div class="link-btn" @click="goToChat">
        <span class="link-icon">💬</span>
        <span class="link-text">进入对话</span>
      </div>
      <div class="link-btn" @click="goToMemory">
        <span class="link-icon">🧸</span>
        <span class="link-text">回忆墙</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

// Mock diary data (in real app, would get from API based on id)
const diaryData = ref({
  id: 1,
  date: '2026-06-01',
  weather: '晴天',
  title: '今天的美好时光',
  content: '和财神一起度过了愉快的一天。我们早上去公园散步，阳光很好，财神的心情也很不错。今天还收到了一个新的小礼物，财神开心地笑了。晚上我们一起看了星星，聊了很多心里话，感觉彼此更亲近了。',
  images: [],
  likes: 12,
  comments: 3,
  views: 45
})

// Like state
const isLiked = ref(false)

// Collect state
const isCollected = ref(false)

// Comments
const commentText = ref('')
const comments = ref([
  { id: 1, avatar: '😊', author: '小明', text: '真温馨!', time: '2小时前' },
  { id: 2, avatar: '🤗', author: '小红', text: '好感人呀', time: '1小时前' },
  { id: 3, avatar: '😍', author: '粉丝', text: '财神要一直幸福呀', time: '30分钟前' }
])

// Navigation
const goBack = () => {
  router.back()
}

const goToChat = () => {
  router.push('/chat')
}

const goToMemory = () => {
  router.push('/growth')
}

// Interactions
const handleLike = () => {
  if (!isLiked.value) {
    isLiked.value = true
    diaryData.value.likes += 5
    alert('点赞成功 +5心情值')
  } else {
    isLiked.value = false
    diaryData.value.likes -= 5
  }
}

const handleComment = () => {
  if (commentText.value.trim()) {
    const newComment = {
      id: comments.value.length + 1,
      avatar: '🙂',
      author: '我',
      text: commentText.value.trim(),
      time: '刚刚'
    }
    comments.value.unshift(newComment)
    diaryData.value.comments += 1
    alert('评论成功')
    commentText.value = ''
  }
}

const handleCollect = () => {
  isCollected.value = !isCollected.value
  if (isCollected.value) {
    alert('已收藏到相册')
  } else {
    alert('已取消收藏')
  }
}
</script>

<style scoped>
.detail-page {
  min-height: 100vh;
  background: #FFF8DC;
  padding-bottom: 100px;
}

/* Header */
.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 20px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  position: sticky;
  top: 0;
  z-index: 100;
}

.back-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}

.arrow {
  font-size: 20px;
  color: #8B4513;
}

.back-text {
  font-size: 14px;
  color: #8B4513;
}

.title {
  font-size: 18px;
  color: #8B4513;
  font-weight: bold;
}

.header-right {
  width: 60px;
}

/* Body */
.detail-body {
  padding: 20px;
  background: #FFF;
  margin: 15px;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.meta-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
}

.diary-date {
  font-size: 14px;
  color: #999;
}

.weather {
  font-size: 14px;
  color: #666;
}

.diary-title {
  font-size: 20px;
  color: #8B4513;
  font-weight: bold;
  margin-bottom: 15px;
}

.diary-content {
  font-size: 15px;
  color: #333;
  line-height: 1.8;
  margin-bottom: 20px;
}

.diary-images {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
  flex-wrap: wrap;
}

.diary-img {
  width: 100px;
  height: 100px;
  border-radius: 8px;
  object-fit: cover;
}

.stats-row {
  display: flex;
  gap: 20px;
  padding-top: 15px;
  border-top: 1px solid #EEE;
  color: #999;
  font-size: 13px;
}

/* Interaction Bar */
.interaction-bar {
  display: flex;
  justify-content: space-around;
  align-items: center;
  padding: 15px 20px;
  background: #FFF;
  margin: 15px;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  position: sticky;
  bottom: 0;
}

.action-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  padding: 10px 15px;
  border-radius: 8px;
  transition: all 0.3s ease;
}

.action-btn:active {
  transform: scale(0.95);
}

.action-btn.liked {
  color: #FF4444;
}

.action-btn.collected {
  color: #FFD700;
}

.action-icon {
  font-size: 20px;
}

.action-text {
  font-size: 12px;
  color: #666;
}

.comment-input-area {
  display: flex;
  gap: 10px;
  flex: 1;
  max-width: 150px;
}

.comment-input {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid #DDD;
  border-radius: 20px;
  font-size: 14px;
  outline: none;
}

.comment-input:focus {
  border-color: #FFD700;
}

.comment-send {
  padding: 8px 15px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #FFF;
  border: none;
  border-radius: 20px;
  font-size: 12px;
  cursor: pointer;
}

.comment-send:disabled {
  background: #CCC;
  cursor: not-allowed;
}

/* Comments Section */
.comments-section {
  padding: 20px;
  background: #FFF;
  margin: 15px;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.section-title {
  font-size: 16px;
  color: #8B4513;
  margin-bottom: 15px;
}

.comment-item {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.comment-avatar {
  font-size: 24px;
}

.comment-content {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.comment-author {
  font-size: 14px;
  color: #8B4513;
  font-weight: bold;
}

.comment-text {
  font-size: 14px;
  color: #333;
}

.comment-time {
  font-size: 12px;
  color: #999;
}

/* Related Links */
.related-links {
  display: flex;
  gap: 15px;
  padding: 20px;
  margin: 15px;
}

.link-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 15px;
  background: #FFF;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  cursor: pointer;
  transition: all 0.3s ease;
}

.link-btn:active {
  transform: scale(0.98);
}

.link-icon {
  font-size: 24px;
}

.link-text {
  font-size: 14px;
  color: #8B4513;
}
</style>