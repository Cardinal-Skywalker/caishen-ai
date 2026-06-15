<template>
  <div class="page-container">
    <!-- Header with Back Button -->
    <div class="page-header">
      <div class="back-btn" @click="goBack">
        <span class="back-icon">&larr;</span>
      </div>
      <h2>金币商店</h2>
      <div class="header-spacer"></div>
    </div>

    <!-- Coin Balance Display -->
    <div class="coin-balance">
      <div class="coin-icon">🪙</div>
      <div class="balance-amount">{{ coinBalance }}</div>
      <div class="balance-label">金币余额</div>
    </div>

    <!-- Category Tabs -->
    <div class="category-tabs">
      <div
        v-for="category in categories"
        :key="category.id"
        class="category-tab"
        :class="{ active: currentCategory === category.id }"
        @click="selectCategory(category.id)"
      >
        {{ category.name }}
      </div>
    </div>

    <!-- Product Grid -->
    <div class="product-grid">
      <div
        v-for="item in filteredProducts"
        :key="item.id"
        class="product-card"
        :class="{ owned: item.owned, previewing: previewItem?.id === item.id, equipped: item.equipped }"
        @click="handlePreview(item)"
      >
        <div class="product-image">{{ item.image }}</div>
        <div class="product-name">{{ item.name }}</div>
        <div class="product-price">
          <span class="price-icon">🪙</span>
          <span class="price-value">{{ item.price }}</span>
        </div>
        <div v-if="item.equipped" class="equipped-badge">✨ 装备中</div>
        <div v-else-if="item.owned" class="owned-actions">
          <span class="owned-badge">已拥有</span>
          <button
            v-if="isEquippableCategory(item.category)"
            class="use-btn"
            :disabled="equippingItemId === item.id"
            @click.stop="equipItem(item)"
          >
            {{ equippingItemId === item.id ? '装备中...' : '使用' }}
          </button>
        </div>
        <button
          v-else
          class="buy-btn"
          :disabled="coinBalance < item.price"
          @click.stop="buyItem(item)"
        >
          购买
        </button>
      </div>
    </div>

    <!-- Try-On Preview Modal -->
    <div v-if="previewItem" class="preview-modal" @click="closePreview">
      <div class="preview-content" @click.stop>
        <div class="preview-fortune">
          <div class="fortune-avatar">{{ previewItem.image }}</div>
          <div class="fortune-name">赵公明</div>
          <div class="fortune-accessory">{{ previewItem.name }}</div>
        </div>
        <div class="preview-actions">
          <button
            class="wear-btn"
            :disabled="previewItem.owned || coinBalance < previewItem.price"
            @click="buyAndWear(previewItem)"
          >
            {{ previewItem.owned ? '已拥有' : `购买 ${previewItem.price}金币` }}
          </button>
          <button class="close-btn" @click="closePreview">关闭</button>
        </div>
      </div>
    </div>

    <!-- Purchase Success Toast -->
    <div v-if="showSuccessToast" class="success-toast">
      <div class="toast-icon">✅</div>
      <div class="toast-text">购买成功!</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

// Token from localStorage (moved to onMounted for reactivity)
const token = ref('')

// Coin balance
const coinBalance = ref(0)

// Categories
const categories = ref([
  { id: 'food', name: '食物' },
  { id: 'item', name: '道具' },
  { id: 'costume', name: '服装' },
  { id: 'background', name: '背景' },
  { id: 'accessory', name: '配饰' },
  { id: 'fortune', name: '福袋' }
])

const currentCategory = ref('food')

// Selected preview item
const previewItem = ref(null)
const showSuccessToast = ref(false)
const equippingItemId = ref(null)

// 判断道具类别是否可装备
const isEquippableCategory = (category) => {
  return category === 'background' || category === 'costume' || category === 'accessory'
}

// 类别名
const categoryName = (category) => {
  return { background: '背景', costume: '服装', accessory: '配饰' }[category] || category
}

// Products data
const products = ref([
  // Food category
  { id: 1, category: 'food', name: '仙桃', price: 50, image: '🍑', owned: false },
  { id: 2, category: 'food', name: '金丹', price: 100, image: '💊', owned: true },
  { id: 3, category: 'food', name: '灵酒', price: 80, image: '🍷', owned: false },
  { id: 4, category: 'food', name: '玉露', price: 30, image: '💧', owned: true },

  // Item category
  { id: 5, category: 'item', name: '金元宝', price: 200, image: '💰', owned: false },
  { id: 6, category: 'item', name: '聚宝盆', price: 500, image: '🏺', owned: false },
  { id: 7, category: 'item', name: '算盘', price: 150, image: '🧮', owned: true },
  { id: 8, category: 'item', name: '天书', price: 300, image: '📜', owned: false },

  // Costume category
  { id: 9, category: 'costume', name: '官服', price: 800, image: '👘', owned: false },
  { id: 10, category: 'costume', name: '龙袍', price: 1200, image: '🐉', owned: false },
  { id: 11, category: 'costume', name: '道袍', price: 600, image: '🧧', owned: true },
  { id: 12, category: 'costume', name: '锦缎', price: 400, image: '🎭', owned: false },

  // Background category
  { id: 13, category: 'background', name: '金山', price: 1000, image: '⛰️', owned: false },
  { id: 14, category: 'background', name: '宫殿', price: 1500, image: '🏛️', owned: false },
  { id: 15, category: 'background', name: '云海', price: 600, image: '☁️', owned: true },
  { id: 16, category: 'background', name: '竹林', price: 500, image: '🎋', owned: false },

  // Fortune category
  { id: 17, category: 'fortune', name: '财运福', price: 300, image: '🧧', owned: false },
  { id: 18, category: 'fortune', name: '长寿福', price: 300, image: '🏮', owned: false },
  { id: 19, category: 'fortune', name: '平安福', price: 200, image: '🏮', owned: true },
  { id: 20, category: 'fortune', name: '吉祥福', price: 400, image: '🎊', owned: false }
])

// Filter products by category
const filteredProducts = computed(() => {
  return products.value.filter(p => p.category === currentCategory.value)
})

// Select category
const selectCategory = (id) => {
  currentCategory.value = id
}

// Preview item
const handlePreview = (item) => {
  previewItem.value = item
}

// Close preview
const closePreview = () => {
  previewItem.value = null
}

// Buy item
const buyItem = async (item) => {
  if (item.owned || coinBalance.value < item.price) return

  try {
    const res = await fetch('/api/shop/buy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token.value}`
      },
      body: JSON.stringify({ item_id: item.id })
    })
    const data = await res.json()

    if (data.success) {
      coinBalance.value = data.coinBalance
      item.owned = true
      showSuccess()
      window.dispatchEvent(new CustomEvent('caishen:inventory-changed', {
        detail: { type: 'buy', itemId: item.id }
      }))
    } else {
      alert(data.message || '购买失败')
    }
  } catch (err) {
    console.error('Buy error:', err)
    alert('购买失败')
  }
}

// Buy and wear
const buyAndWear = async (item) => {
  if (item.owned || coinBalance.value < item.price) return

  try {
    const res = await fetch('/api/shop/buy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token.value}`
      },
      body: JSON.stringify({ item_id: item.id })
    })
    const data = await res.json()

    if (data.success) {
      coinBalance.value = data.coinBalance
      item.owned = true
      closePreview()
      showSuccess()
      window.dispatchEvent(new CustomEvent('caishen:inventory-changed', {
        detail: { type: 'buy-and-wear', itemId: item.id }
      }))
    } else {
      alert(data.message || '购买失败')
    }
  } catch (err) {
    console.error('Buy error:', err)
    alert('购买失败')
  }
}

// Equip a background or costume item
const equipItem = async (item) => {
  if (!item.owned || equippingItemId.value) return
  equippingItemId.value = item.id
  try {
    const res = await fetch('/api/fortune-assets/equip', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token.value}`
      },
      body: JSON.stringify({ item_id: item.id, slot: item.category })
    })
    const data = await res.json()
    if (data.success) {
      // Mark all items in same category as unequipped, this one as equipped
      products.value.forEach(p => {
        if (p.category === item.category) p.equipped = false
      })
      item.equipped = true
      showSuccess()

      // Notify other components (home page) to refresh visual
      window.dispatchEvent(new CustomEvent('caishen:inventory-changed', {
        detail: { type: 'equip', itemId: item.id, slot: item.category }
      }))

      // If backend says we need a combination image, show hint
      if (data.needs_combination_generation) {
        // Background generation will happen on next /visual call
        console.log('[Shop] Combination image will be generated on next view')
      }
    } else {
      alert(data.message || '装备失败')
    }
  } catch (err) {
    console.error('Equip error:', err)
    alert('装备失败')
  } finally {
    equippingItemId.value = null
  }
}

// Unequip an item
const unequipItem = async (item) => {
  if (!item.equipped) return
  try {
    const res = await fetch('/api/fortune-assets/unequip', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token.value}`
      },
      body: JSON.stringify({ slot: item.category })
    })
    const data = await res.json()
    if (data.success) {
      item.equipped = false
      window.dispatchEvent(new CustomEvent('caishen:inventory-changed', {
        detail: { type: 'unequip', slot: item.category }
      }))
    }
  } catch (err) {
    console.error('Unequip error:', err)
  }
}

// Fetch shop items on mount
onMounted(async () => {
  token.value = localStorage.getItem('caigod_token') || ''
  console.log('Shop page token:', token.value ? 'exists' : 'missing')
  try {
    const res = await fetch('/api/shop/items', {
      headers: { 'Authorization': `Bearer ${token.value}` }
    })
    const data = await res.json()
    console.log('Shop API response:', data)
    if (data.items) {
      coinBalance.value = data.coinBalance
      // Use API items directly
      products.value = data.items.map(item => ({
        id: item.id,
        category: item.category,
        name: item.name,
        price: item.price,
        image: item.icon_url || '🎁',
        owned: item.owned > 0,
        equipped: false
      }))
    }
  } catch (err) {
    console.error('Fetch items error:', err)
  }
  // Also load equipped state from visual config
  await loadEquippedState()
})

// Load user's currently equipped background/costume IDs
const loadEquippedState = async () => {
  try {
    const res = await fetch('/api/fortune-assets/visual', {
      headers: { 'Authorization': `Bearer ${token.value}` }
    })
    const data = await res.json()
    if (data.success && data.visual) {
      const bgId = data.visual.equipped_background_id
      const costumeId = data.visual.equipped_costume_id
      products.value.forEach(p => {
        if (p.category === 'background' && p.id === bgId) p.equipped = true
        if (p.category === 'costume' && p.id === costumeId) p.equipped = true
      })
    }
  } catch (err) {
    console.error('Load equipped state error:', err)
  }
}

// Show success toast
const showSuccess = () => {
  showSuccessToast.value = true
  setTimeout(() => {
    showSuccessToast.value = false
  }, 1500)
}

// Navigate back
const goBack = () => {
  window.history.back()
}
</script>

<style scoped>
.page-container {
  min-height: 500px;
  padding-bottom: 20px;
}

/* Header */
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
}

.back-btn {
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.back-icon {
  font-size: 24px;
  color: #333;
}

.page-header h2 {
  font-size: 18px;
  color: #333;
}

.header-spacer {
  width: 30px;
}

/* Coin Balance */
.coin-balance {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 20px;
  background: linear-gradient(135deg, #FFF8DC, #FFE4B5);
  margin: 15px;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.coin-icon {
  font-size: 32px;
}

.balance-amount {
  font-size: 28px;
  color: #FF8C00;
  font-weight: bold;
}

.balance-label {
  font-size: 14px;
  color: #8B4513;
}

/* Category Tabs */
.category-tabs {
  display: flex;
  gap: 10px;
  padding: 0 15px;
  overflow-x: auto;
  margin-bottom: 15px;
}

.category-tab {
  padding: 8px 16px;
  background: #FFF;
  border-radius: 20px;
  font-size: 14px;
  color: #666;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
}

.category-tab.active {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #333;
  font-weight: bold;
}

/* Product Grid */
.product-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  padding: 0 15px;
}

.product-card {
  background: #FFF;
  border-radius: 12px;
  padding: 15px;
  text-align: center;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.product-card:active {
  transform: scale(0.98);
}

.product-card.owned {
  background: linear-gradient(135deg, #F5F5F5, #E8E8E8);
}

.product-card.previewing {
  box-shadow: 0 0 0 3px #FFD700;
}

.product-image {
  font-size: 40px;
  margin-bottom: 8px;
}

.product-name {
  font-size: 14px;
  color: #333;
  margin-bottom: 8px;
}

.product-price {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin-bottom: 10px;
}

.price-icon {
  font-size: 14px;
}

.price-value {
  font-size: 16px;
  color: #FF8C00;
  font-weight: bold;
}

.owned-badge {
  font-size: 12px;
  color: #4CAF50;
  background: #E8F5E9;
  padding: 4px 12px;
  border-radius: 12px;
  display: inline-block;
}

.equipped-badge {
  font-size: 12px;
  color: #fff;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  padding: 4px 12px;
  border-radius: 12px;
  display: inline-block;
  font-weight: bold;
  box-shadow: 0 2px 6px rgba(255, 165, 0, 0.4);
}

.owned-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
}

.use-btn {
  width: 100%;
  padding: 6px 0;
  background: #fff;
  border: 1px solid #FFD700;
  color: #FF8C00;
  font-size: 12px;
  border-radius: 6px;
  cursor: pointer;
  font-weight: bold;
  transition: all 0.2s;
}

.use-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #fff;
}

.use-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.product-card.equipped {
  background: linear-gradient(135deg, #FFF8DC, #FFE4B5);
  border: 2px solid #FFD700;
  box-shadow: 0 4px 12px rgba(255, 215, 0, 0.3);
}

.buy-btn {
  width: 100%;
  padding: 8px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border: none;
  border-radius: 8px;
  font-size: 14px;
  color: #333;
  cursor: pointer;
}

.buy-btn:disabled {
  background: #E0E0E0;
  color: #999;
}

/* Preview Modal */
.preview-modal {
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

.preview-content {
  background: #FFF;
  border-radius: 16px;
  padding: 30px;
  width: 80%;
  max-width: 300px;
  text-align: center;
}

.preview-fortune {
  margin-bottom: 20px;
}

.fortune-avatar {
  font-size: 60px;
  margin-bottom: 10px;
}

.fortune-name {
  font-size: 18px;
  color: #8B4513;
  font-weight: bold;
  margin-bottom: 5px;
}

.fortune-accessory {
  font-size: 14px;
  color: #666;
}

.preview-actions {
  display: flex;
  gap: 10px;
  flex-direction: column;
}

.wear-btn {
  width: 100%;
  padding: 12px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  border: none;
  border-radius: 8px;
  font-size: 16px;
  color: #333;
  cursor: pointer;
}

.wear-btn:disabled {
  background: #E0E0E0;
  color: #999;
}

.close-btn {
  width: 100%;
  padding: 12px;
  background: #F5F5F5;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  color: #666;
  cursor: pointer;
}

/* Success Toast */
.success-toast {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(0, 0, 0, 0.8);
  padding: 20px 40px;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  z-index: 2000;
  animation: fadeIn 0.3s;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translate(-50%, -40%);
  }
  to {
    opacity: 1;
    transform: translate(-50%, -50%);
  }
}

.toast-icon {
  font-size: 40px;
}

.toast-text {
  font-size: 18px;
  color: #FFF;
}
</style>