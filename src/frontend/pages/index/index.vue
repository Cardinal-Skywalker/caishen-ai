<!-- 财神AI玩偶 - 首页 -->
<template>
  <view class="container">
    <!-- 顶部欢迎区 -->
    <view class="header">
      <text class="title">欢迎来到财神AI玩偶</text>
      <text class="subtitle">连接你的专属财神，获得财运和陪伴</text>
    </view>
    
    <!-- 财神形象区 -->
    <view class="fortune-avatar">
      <view class="avatar-circle">
        <text class="avatar-emoji">🧧</text>
      </view>
      <text class="fortune-name">赵公明·正财神</text>
    </view>
    
    <!-- 状态面板 -->
    <view class="status-panel">
      <view class="status-item">
        <text class="status-label">心情</text>
        <view class="progress-bar">
          <view class="progress-fill" :style="{width: mood + '%'}"></view>
        </view>
        <text class="status-value">{{ mood }}%</text>
      </view>
      
      <view class="status-item">
        <text class="status-label">精力</text>
        <view class="progress-bar">
          <view class="progress-fill energy" :style="{width: energy + '%'}"></view>
        </view>
        <text class="status-value">{{ energy }}</text>
      </view>
      
      <view class="status-item">
        <text class="status-label">亲密度</text>
        <view class="progress-bar">
          <view class="progress-fill intimacy" :style="{width: (intimacy/10) + '%'}"></view>
        </view>
        <text class="status-value">{{ intimacy }}</text>
      </view>
    </view>
    
    <!-- 快捷操作 -->
    <view class="quick-actions">
      <button class="action-btn primary" @click="openChat">对话</button>
      <button class="action-btn" @click="showMore">更多</button>
    </view>
    
    <view class="quick-phrases">
      <button class="phrase-btn" @click="sendPhrase('早安')">早安</button>
      <button class="phrase-btn" @click="sendPhrase('辛苦了')">辛苦了</button>
      <button class="phrase-btn" @click="sendPhrase('今天财运如何？')">财运如何？</button>
      <button class="phrase-btn" @click="sendPhrase('我好想你')">我好想你</button>
    </view>
    
    <!-- 金币显示 -->
    <view class="coin-display">
      <text class="coin-icon">💰</text>
      <text class="coin-amount">{{ coins }}</text>
    </view>
  </view>
</template>

<script>
export default {
  data() {
    return {
      fortuneName: '赵公明',
      fortuneTitle: '正财神',
      mood: 75,
      energy: 85,
      intimacy: 320,
      coins: 150,
      relationshipLevel: 3,
      isOnline: false
    }
  },
  onLoad() {
    this.checkStatus()
  },
  methods: {
    checkStatus() {
      console.log('Checking fortune status...')
    },
    openChat() {
      uni.navigateTo({
        url: '/pages/chat/chat'
      })
    },
    showMore() {
      uni.showActionSheet({
        itemList: ['喂食', '睡觉', '送礼', '查看日记'],
        success: (res) => {
          console.log('Selected:', res.tapIndex)
        }
      })
    },
    sendPhrase(text) {
      console.log('Sending phrase:', text)
      uni.showToast({
        title: text,
        icon: 'none'
      })
    }
  }
}
</script>

<style>
.container {
  min-height: 100vh;
  background: linear-gradient(180deg, #FFF8DC 0%, #FFE4B5 100%);
  padding: 40rpx;
}

.header {
  text-align: center;
  margin-bottom: 60rpx;
}

.title {
  font-size: 48rpx;
  font-weight: bold;
  color: #8B4513;
  display: block;
}

.subtitle {
  font-size: 28rpx;
  color: #A0522D;
  display: block;
  margin-top: 10rpx;
}

.fortune-avatar {
  text-align: center;
  margin: 40rpx 0;
}

.avatar-circle {
  width: 240rpx;
  height: 240rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #FFD700 0%, #FFA500 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
  box-shadow: 0 8rpx 24rpx rgba(255, 165, 0, 0.4);
}

.avatar-emoji {
  font-size: 120rpx;
}

.fortune-name {
  font-size: 36rpx;
  color: #8B4513;
  font-weight: bold;
  margin-top: 20rpx;
  display: block;
}

.status-panel {
  background: rgba(255, 255, 255, 0.9);
  border-radius: 24rpx;
  padding: 30rpx;
  margin: 30rpx 0;
}

.status-item {
  display: flex;
  align-items: center;
  margin: 20rpx 0;
}

.status-label {
  width: 120rpx;
  font-size: 28rpx;
  color: #666;
}

.progress-bar {
  flex: 1;
  height: 20rpx;
  background: #EEE;
  border-radius: 10rpx;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #FFD700, #FFA500);
  border-radius: 10rpx;
  transition: width 0.3s ease;
}

.progress-fill.energy {
  background: linear-gradient(90deg, #87CEEB, #4682B4);
}

.progress-fill.intimacy {
  background: linear-gradient(90deg, #FF69B4, #FF1493);
}

.status-value {
  width: 80rpx;
  text-align: right;
  font-size: 28rpx;
  color: #333;
}

.quick-actions {
  display: flex;
  gap: 20rpx;
  margin: 40rpx 0;
}

.action-btn {
  flex: 1;
  height: 80rpx;
  border-radius: 40rpx;
  background: #FFF;
  border: 2rpx solid #FFD700;
  color: #8B4513;
  font-size: 30rpx;
}

.action-btn.primary {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #FFF;
  border: none;
}

.quick-phrases {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
  justify-content: center;
  margin: 30rpx 0;
}

.phrase-btn {
  padding: 20rpx 30rpx;
  background: rgba(255, 215, 0, 0.2);
  border-radius: 30rpx;
  font-size: 28rpx;
  color: #8B4513;
  border: none;
}

.coin-display {
  text-align: center;
  margin-top: 40rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
}

.coin-icon {
  font-size: 40rpx;
}

.coin-amount {
  font-size: 40rpx;
  font-weight: bold;
  color: #8B4513;
}
</style>