<!-- 财神AI玩偶 - 我的仓库 -->
<template>
  <div class="inventory-page">
    <!-- 头部 -->
    <div class="header">
      <span class="back-btn" @click="goBack">←</span>
      <h2>我的仓库</h2>
      <span class="total-count">{{ totalItems }}件</span>
    </div>

    <!-- 道具网格 -->
    <div class="item-grid" v-if="inventory.length > 0">
      <div
        v-for="item in inventory"
        :key="item.itemId"
        class="item-card"
        :class="{ disabled: item.quantity === 0 }"
        @click="handleItemClick(item)"
      >
        <div class="item-image">{{ item.itemImage }}</div>
        <div class="item-name">{{ item.itemName }}</div>
        <div class="quantity-badge" :class="{ 'zero': item.quantity === 0 }">×{{ item.quantity }}</div>
        <div v-if="item.isGiftable" class="giftable-badge">可送礼</div>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else class="empty-state">
      <span class="empty-icon">📦</span>
      <p>暂无物品</p>
      <p class="empty-hint">去商店购买一些吧~</p>
      <button class="go-shop-btn" @click="goShop">前往商店</button>
    </div>

    <!-- 送礼确认弹窗 -->
    <div v-if="showGiftModal" class="modal-overlay" @click="closeModal">
      <div class="modal-content" @click.stop>
        <h3>🎁 送礼确认</h3>
        <div class="selected-item">
          <span class="item-emoji">{{ selectedItem.itemImage }}</span>
          <span class="item-name">{{ selectedItem.itemName }}</span>
        </div>
        <div class="item-info">
          <span>当前拥有: ×{{ selectedItem.quantity }}</span>
          <span>将送出: ×{{ giftQuantity }}</span>
        </div>
        <input
          v-model="giftMessage"
          class="gift-message-input"
          placeholder="写一句祝福语（可选）"
          maxlength="50"
        />
        <div class="modal-buttons">
          <button class="cancel-btn" @click="closeModal">取消</button>
          <button
            class="confirm-btn"
            @click="confirmGift"
            :disabled="gifting"
          >
            {{ gifting ? '送礼中...' : '确认送礼' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 送礼结果提示 -->
    <div v-if="giftResult.show" class="result-toast" :class="giftResult.type">
      <span class="result-icon">{{ giftResult.icon }}</span>
      <span class="result-text">{{ giftResult.message }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

// 仓库数据
const inventory = ref([])
const loading = ref(false)

// 弹窗状态
const showGiftModal = ref(false)
const selectedItem = ref({})
const giftQuantity = ref(1)
const giftMessage = ref('')
const gifting = ref(false)

// 结果提示
const giftResult = ref({
  show: false,
  type: 'success',
  icon: '🎉',
  message: ''
})

// 计算属性
const totalItems = computed(() => {
  return inventory.value.filter(item => item.quantity > 0).length
})

// 获取仓库数据
const loadInventory = async () => {
  loading.value = true
  try {
    const res = await fetch('/api/inventory', {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('caigod_token') || DEMO_TOKEN}`
      }
    })
    const data = await res.json()
    if (data.success && data.inventory) {
      inventory.value = data.inventory
    }
  } catch (err) {
    console.error('Load inventory error:', err)
    showResult('error', '❌', '加载仓库失败')
  } finally {
    loading.value = false
  }
}

// Demo token constant
const DEMO_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOjEsImlhdCI6MTc4MDU2MTg4NCwiZXhwIjoxNzgxMTY2Njg0fQ.O61LOxEC-zTt3rUG5ooVhpHa00wCe5p5she7GN2hWME'

// 返回
const goBack = () => {
  router.back()
}

// 去商店
const goShop = () => {
  router.push('/shop')
}

// 点击物品
const handleItemClick = (item) => {
  if (item.quantity === 0) {
    showResult('warning', '⚠️', '该物品已用完')
    return
  }
  if (!item.isGiftable) {
    showResult('info', 'ℹ️', '该物品不可送礼')
    return
  }
  selectedItem.value = { ...item }
  giftQuantity.value = 1
  giftMessage.value = ''
  showGiftModal.value = true
}

// 关闭弹窗
const closeModal = () => {
  showGiftModal.value = false
  selectedItem.value = {}
  giftMessage.value = ''
}

// 确认送礼
const confirmGift = async () => {
  if (gifting.value) return

  gifting.value = true
  try {
    const res = await fetch('/api/inventory/gift', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('caigod_token') || DEMO_TOKEN}`
      },
      body: JSON.stringify({
        itemId: selectedItem.value.itemId,
        quantity: giftQuantity.value,
        message: giftMessage.value
      })
    })
    const data = await res.json()

    if (data.success) {
      showResult('success', '🎉', `送礼成功！${data.reward?.intimacyBonus ? `亲密+${data.reward.intimacyBonus} 心情+${data.reward.moodBonus}` : ''}`)
      closeModal()
      // 刷新仓库
      await loadInventory()
    } else {
      showResult('error', '❌', data.message || '送礼失败')
    }
  } catch (err) {
    console.error('Gift error:', err)
    showResult('error', '❌', '送礼出错啦')
  } finally {
    gifting.value = false
  }
}

// 显示结果提示
const showResult = (type, icon, message) => {
  giftResult.value = { show: true, type, icon, message }
  setTimeout(() => {
    giftResult.value.show = false
  }, 3000)
}

// 页面加载
onMounted(() => {
  // Set demo token if not exists
  if (!localStorage.getItem('caigod_token')) {
    localStorage.setItem('caigod_token', DEMO_TOKEN)
  }
  loadInventory()
})
</script>

<style scoped>
.inventory-page {
  min-height: 100vh;
  background: #FFF8DC;
  padding-bottom: 20px;
}

/* 头部 */
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15px 20px;
  background: #FFD700;
  position: sticky;
  top: 0;
  z-index: 100;
}

.back-btn {
  font-size: 24px;
  cursor: pointer;
  padding: 5px 10px;
}

.header h2 {
  margin: 0;
  font-size: 18px;
  color: #8B4513;
}

.total-count {
  font-size: 14px;
  color: #8B4513;
  background: rgba(255, 255, 255, 0.5);
  padding: 4px 12px;
  border-radius: 15px;
}

/* 道具网格 */
.item-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 15px;
  padding: 20px;
}

.item-card {
  background: #FFF;
  border-radius: 12px;
  padding: 15px;
  text-align: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  cursor: pointer;
  position: relative;
  transition: all 0.2s ease;
}

.item-card:active {
  transform: scale(0.98);
}

.item-card.disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background: #F5F5F5;
}

.item-card.disabled:active {
  transform: none;
}

.item-image {
  font-size: 40px;
  margin-bottom: 8px;
}

.item-name {
  font-size: 14px;
  color: #333;
  margin-bottom: 5px;
}

.quantity-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  background: #FFD700;
  color: #FFF;
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: bold;
}

.quantity-badge.zero {
  background: #999;
}

.giftable-badge {
  font-size: 10px;
  color: #4CAF50;
  margin-top: 5px;
}

/* 空状态 */
.empty-state {
  text-align: center;
  padding: 60px 20px;
}

.empty-icon {
  font-size: 60px;
  display: block;
  margin-bottom: 20px;
}

.empty-state p {
  margin: 10px 0;
  color: #666;
}

.empty-hint {
  font-size: 14px;
  color: #999;
}

.go-shop-btn {
  margin-top: 20px;
  padding: 12px 30px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border: none;
  border-radius: 25px;
  color: #FFF;
  font-size: 16px;
  cursor: pointer;
}

/* 弹窗 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: #FFF;
  border-radius: 16px;
  padding: 25px;
  width: 85%;
  max-width: 320px;
}

.modal-content h3 {
  margin: 0 0 20px;
  text-align: center;
  color: #8B4513;
}

.selected-item {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 15px;
  background: #FFF8DC;
  border-radius: 10px;
  margin-bottom: 15px;
}

.item-emoji {
  font-size: 30px;
}

.item-info {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
  color: #666;
  margin-bottom: 15px;
}

.gift-message-input {
  width: 100%;
  padding: 12px;
  border: 1px solid #DDD;
  border-radius: 8px;
  font-size: 14px;
  box-sizing: border-box;
  margin-bottom: 15px;
}

.gift-message-input:focus {
  outline: none;
  border-color: #FFD700;
}

.modal-buttons {
  display: flex;
  gap: 10px;
}

.cancel-btn, .confirm-btn {
  flex: 1;
  padding: 12px;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
}

.cancel-btn {
  background: #F5F5F5;
  border: none;
  color: #666;
}

.confirm-btn {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border: none;
  color: #FFF;
}

.confirm-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 结果提示 */
.result-toast {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(0, 0, 0, 0.8);
  color: #FFF;
  padding: 20px 30px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  z-index: 2000;
  animation: fadeInOut 3s ease forwards;
}

.result-icon {
  font-size: 24px;
}

@keyframes fadeInOut {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
  10% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  90% { opacity: 1; }
  100% { opacity: 0; }
}
</style>