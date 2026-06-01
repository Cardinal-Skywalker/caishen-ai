<template>
  <view class="diary-page">
    <view class="header">
      <text class="title">日记</text>
    </view>
    <view class="content">
      <text class="placeholder">日记功能开发中...</text>
    </view>
  </view>
</template>

<script setup lang="ts">
</script>

<style scoped>
.diary-page {
  min-height: 100vh;
  background-color: #FFF8DC;
  padding: 20px;
}
.header {
  text-align: center;
  margin-bottom: 40px;
}
.title {
  font-size: 24px;
  font-weight: bold;
  color: #333;
}
.content {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 300px;
}
.placeholder {
  color: #666;
  font-size: 16px;
}
</style>