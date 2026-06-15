<!-- 财神AI玩偶 - 仓库页面（含装备管理） -->
<template>
  <div class="inventory-page">
    <!-- 头部 -->
    <div class="header">
      <span class="back-btn" @click="goBack">←</span>
      <h2>我的仓库</h2>
      <span class="total-count">{{ totalItems }}件</span>
    </div>

    <!-- 当前装备概览 -->
    <div class="equipped-section" v-if="hasAnyEquipped">
      <h3 class="section-title">当前装备</h3>
      <div class="equipped-grid">
        <div v-if="equippedBg" class="equipped-card">
          <div class="eq-icon">🏯</div>
          <div class="eq-info">
            <div class="eq-name">{{ equippedBg.name }}</div>
            <div class="eq-type">背景</div>
          </div>
          <button class="unequip-btn" @click="unequipItem('background', 0)">卸下</button>
        </div>
        <div v-if="equippedCostume" class="equipped-card">
          <div class="eq-icon">👘</div>
          <div class="eq-info">
            <div class="eq-name">{{ equippedCostume.name }}</div>
            <div class="eq-type">服装</div>
          </div>
          <button class="unequip-btn" @click="unequipItem('costume', 0)">卸下</button>
        </div>
        <div v-if="equippedAccessory" class="equipped-card">
          <div class="eq-icon">⚔️</div>
          <div class="eq-info">
            <div class="eq-name">{{ equippedAccessory.name }}</div>
            <div class="eq-type">配饰</div>
          </div>
          <button class="unequip-btn" @click="unequipItem('accessory', 0)">卸下</button>
        </div>
      </div>
    </div>

    <!-- 分类标签 -->
    <div class="category-tabs">
      <div
        v-for="cat in categories"
        :key="cat.id"
        class="cat-tab"
        :class="{ active: currentCategory === cat.id }"
        @click="currentCategory = cat.id"
      >
        {{ cat.name }} ({{ getCountByCategory(cat.id) }})
      </div>
    </div>

    <!-- 道具网格 -->
    <div v-if="loading" class="loading">加载中...</div>
    <div v-else-if="filteredItems.length > 0" class="item-grid">
      <div
        v-for="item in filteredItems"
        :key="item.itemId"
        class="item-card"
        :class="{ disabled: item.quantity === 0, equipped: isItemEquipped(item) }"
      >
        <div class="item-image" @click="handleItemClick(item)">{{ item.itemImage }}</div>
        <div class="item-name" @click="handleItemClick(item)">{{ item.itemName }}</div>
        <div class="item-meta">
          <span class="item-type">{{ getCategoryName(item.category) }}</span>
          <span class="quantity-badge" :class="{ 'zero': item.quantity === 0 }">×{{ item.quantity }}</span>
        </div>
        <div v-if="isItemEquipped(item)" class="action-mark equipped-mark">✨ 装备中</div>
        <div v-else class="action-buttons">
          <button
            v-if="isEquippable(item.category) && item.quantity > 0"
            class="act-btn equip-btn"
            @click.stop="quickEquip(item)"
            :disabled="busyEquipId === item.itemId"
          >
            {{ busyEquipId === item.itemId ? '...' : '装备' }}
          </button>
          <button
            v-if="item.category === 'food' && item.quantity > 0"
            class="act-btn feed-btn"
            @click.stop="quickFeed(item)"
            :disabled="busyFeedId === item.itemId"
          >
            {{ busyFeedId === item.itemId ? '...' : '投喂' }}
          </button>
          <button
            v-if="item.isGiftable && item.category !== 'food' && item.quantity > 0"
            class="act-btn gift-btn"
            @click.stop="quickGift(item)"
            :disabled="busyGiftId === item.itemId"
          >
            {{ busyGiftId === item.itemId ? '...' : '赠送' }}
          </button>
        </div>
      </div>
    </div>

    <div v-else class="empty-state">
      <span class="empty-icon">📦</span>
      <p>暂无{{ getCategoryName(currentCategory) }}</p>
      <p class="empty-hint">去商店购买一些吧~</p>
      <button class="go-shop-btn" @click="goShop">前往商店</button>
    </div>

    <!-- 投喂弹窗 -->
    <div v-if="showFeedModal" class="modal-overlay" @click="closeFeedModal">
      <div class="modal-content" @click.stop>
        <h3>🍱 投喂</h3>
        <div class="selected-item">
          <span class="item-emoji">{{ selectedItem.itemImage }}</span>
          <span class="item-name">{{ selectedItem.itemName }}</span>
        </div>
        <div class="item-info">
          <span>当前拥有: ×{{ selectedItem.quantity }}</span>
        </div>
        <p class="feed-hint">投喂食物会提升财神的心情、精力和亲密度</p>
        <div class="feed-effects">
          <div class="effect-item">
            <span class="effect-icon">😊</span>
            <span class="effect-label">心情</span>
            <span class="effect-value">+{{ selectedItem.effect_mood || 0 }}</span>
          </div>
          <div class="effect-item">
            <span class="effect-icon">⚡</span>
            <span class="effect-label">精力</span>
            <span class="effect-value">+{{ selectedItem.effect_energy || 0 }}</span>
          </div>
          <div class="effect-item">
            <span class="effect-icon">💕</span>
            <span class="effect-label">亲密</span>
            <span class="effect-value">+5</span>
          </div>
        </div>
        <div class="modal-buttons">
          <button class="cancel-btn" @click="closeFeedModal">取消</button>
          <button
            class="confirm-btn"
            @click="confirmFeed"
            :disabled="feeding"
          >
            {{ feeding ? '投喂中...' : '投喂 1 个' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 送礼弹窗 -->
    <div v-if="showGiftModal" class="modal-overlay" @click="closeGiftModal">
      <div class="modal-content" @click.stop>
        <h3>🎁 送礼</h3>
        <div class="selected-item">
          <span class="item-emoji">{{ selectedItem.itemImage }}</span>
          <span class="item-name">{{ selectedItem.itemName }}</span>
        </div>
        <div class="item-info">
          <span>当前拥有: ×{{ selectedItem.quantity }}</span>
        </div>
        <input
          v-model="giftMessage"
          class="gift-message-input"
          placeholder="写一句祝福语（可选）"
          maxlength="50"
        />
        <div class="modal-buttons">
          <button class="cancel-btn" @click="closeGiftModal">取消</button>
          <button
            class="confirm-btn"
            @click="confirmGift"
            :disabled="gifting"
          >
            {{ gifting ? '送礼中...' : '赠送 1 个' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 投喂/送礼结果提示 -->
    <div v-if="result.show" class="result-toast" :class="result.type">
      <span class="result-icon">{{ result.icon }}</span>
      <span class="result-text">{{ result.message }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { getToken } from '@/utils/auth'

const router = useRouter()

// 当前选中的分类
const currentCategory = ref('all')
const categories = [
  { id: 'all', name: '全部' },
  { id: 'food', name: '食物' },
  { id: 'item', name: '道具' },
  { id: 'costume', name: '服装' },
  { id: 'background', name: '背景' },
  { id: 'accessory', name: '配饰' }
]

// 数据
const inventory = ref([])
const loading = ref(false)
const equipped = ref({ background: null, costume: null, accessory: null })

// 弹窗状态
const showFeedModal = ref(false)
const showGiftModal = ref(false)
const selectedItem = ref({})
const giftMessage = ref('')
const feeding = ref(false)
const gifting = ref(false)

// 装备/投喂结果
const result = ref({ show: false, type: 'success', icon: '🎉', message: '' })

// 监听来自其他页面的事件
const handleInventoryChanged = () => {
  console.log('[Inventory] Inventory changed event, reloading')
  loadInventory()
  loadEquipped()
}
onMounted(() => {
  window.addEventListener('caishen:inventory-changed', handleInventoryChanged)
})
onUnmounted(() => {
  window.removeEventListener('caishen:inventory-changed', handleInventoryChanged)
})

// 计算属性
const totalItems = computed(() => inventory.value.filter(i => i.quantity > 0).length)

const filteredItems = computed(() => {
  if (currentCategory.value === 'all') return inventory.value
  return inventory.value.filter(i => i.category === currentCategory.value)
})

const hasAnyEquipped = computed(() =>
  equipped.value.background || equipped.value.costume || equipped.value.accessory
)

const equippedBg = computed(() => equipped.value.background)
const equippedCostume = computed(() => equipped.value.costume)
const equippedAccessory = computed(() => equipped.value.accessory)

function getCategoryName(category) {
  const map = { food: '食物', item: '道具', costume: '服装', background: '背景', accessory: '配饰', fortune: '福袋' }
  return map[category] || '物品'
}

function isEquippable(category) {
  return category === 'background' || category === 'costume' || category === 'accessory'
}

function isItemEquipped(item) {
  if (item.category === 'background' && equipped.value.background?.id === item.itemId) return true
  if (item.category === 'costume' && equipped.value.costume?.id === item.itemId) return true
  if (item.category === 'accessory' && equipped.value.accessory?.id === item.itemId) return true
  return false
}

function getCountByCategory(catId) {
  if (catId === 'all') return inventory.value.length
  return inventory.value.filter(i => i.category === catId).length
}

// 加载仓库数据
const loadInventory = async () => {
  loading.value = true
  try {
    const token = getToken()
    if (!token) {
      showResult('error', '❌', '请先登录')
      return
    }
    const res = await fetch('/api/inventory', {
      headers: { 'Authorization': `Bearer ${token}` }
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

// 加载当前装备
const loadEquipped = async () => {
  try {
    const token = getToken()
    if (!token) return
    const res = await fetch('/api/fortune-assets/visual', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    const data = await res.json()
    if (data.success && data.visual) {
      equipped.value = {
        background: data.visual.equipped_background,
        costume: data.visual.equipped_costume,
        accessory: data.visual.equipped_accessory
      }
    }
  } catch (err) {
    console.error('Load equipped error:', err)
  }
}

// 返回
const goBack = () => {
  router.back()
}

// 去商店
const goShop = () => {
  router.push('/shop')
}

// 点击物品 (现在主要由按钮触发，保留作为兜底)
const handleItemClick = (item) => {
  if (item.quantity === 0) {
    showResult('warning', '⚠️', '该物品已用完')
    return
  }
  selectedItem.value = { ...item }

  // 食物类 → 投喂弹窗
  if (item.category === 'food') {
    showFeedModal.value = true
    return
  }

  // 装备类（背景/服装/配饰）→ 装备（无弹窗直接装备）
  if (isEquippable(item.category) && !item.isGiftable) {
    equipItem(item)
    return
  }

  // 道具类（不可装备但可赠送）→ 送礼弹窗
  if (item.isGiftable && !isEquippable(item.category)) {
    showGiftModal.value = true
    return
  }

  // 既是装备又可赠送 → 显示提示
  if (isEquippable(item.category) && item.isGiftable) {
    showResult('info', '💡', '请使用卡片下方的按钮：装备或赠送')
    return
  }

  showResult('info', 'ℹ️', '该物品不可使用')
}

// Quick equip (single action from card button)
const busyEquipId = ref(null)
const quickEquip = async (item) => {
  if (busyEquipId.value || item.quantity === 0) return
  busyEquipId.value = item.itemId
  try {
    await equipItem(item)
  } finally {
    busyEquipId.value = null
  }
}

// Quick gift (opens modal)
const busyGiftId = ref(null)
const quickGift = (item) => {
  if (busyGiftId.value || item.quantity === 0) return
  selectedItem.value = { ...item }
  showGiftModal.value = true
}

// Quick feed (opens modal)
const busyFeedId = ref(null)
const quickFeed = (item) => {
  if (busyFeedId.value || item.quantity === 0) return
  selectedItem.value = { ...item }
  showFeedModal.value = true
}

// 装备物品
const equipItem = async (item) => {
  const token = getToken()
  if (!token) {
    showResult('error', '❌', '请先登录')
    return
  }
  try {
    const res = await fetch('/api/fortune-assets/equip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ item_id: item.itemId, slot: item.category })
    })
    const data = await res.json()
    if (data.success) {
      showResult('success', '✨', `已装备 ${item.itemName}`)
      // Notify other pages
      window.dispatchEvent(new CustomEvent('caishen:inventory-changed', {
        detail: { type: 'equip', itemId: item.itemId, slot: item.category }
      }))
      // Refresh local state
      await loadEquipped()
    } else {
      showResult('error', '❌', data.message || '装备失败')
    }
  } catch (err) {
    console.error('Equip error:', err)
    showResult('error', '❌', '装备出错啦')
  }
}

// 卸下装备
const unequipItem = async (slot, _idx) => {
  const token = getToken()
  if (!token) return
  try {
    const res = await fetch('/api/fortune-assets/unequip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ slot })
    })
    const data = await res.json()
    if (data.success) {
      showResult('success', '✅', `已卸下 ${slot === 'background' ? '背景' : slot === 'costume' ? '服装' : '配饰'}`)
      window.dispatchEvent(new CustomEvent('caishen:inventory-changed', {
        detail: { type: 'unequip', slot }
      }))
      await loadEquipped()
    }
  } catch (err) {
    console.error('Unequip error:', err)
  }
}

// 投喂
const closeFeedModal = () => {
  showFeedModal.value = false
  selectedItem.value = {}
}

const confirmFeed = async () => {
  if (feeding.value) return
  const token = getToken()
  if (!token) return

  feeding.value = true
  try {
    const res = await fetch('/api/inventory/feed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ item_id: selectedItem.value.itemId, quantity: 1 })
    })
    const data = await res.json()
    if (data.success) {
      showResult('success', '🍱', `投喂成功！心情+${data.mood_gained || 0} 精力+${data.energy_gained || 0} 亲密+${data.intimacy_gained || 0}`)
      closeFeedModal()
      await loadInventory()
      window.dispatchEvent(new CustomEvent('caishen:inventory-changed', { detail: { type: 'feed' } }))
    } else {
      showResult('error', '❌', data.message || '投喂失败')
    }
  } catch (err) {
    console.error('Feed error:', err)
    showResult('error', '❌', '投喂出错啦')
  } finally {
    feeding.value = false
  }
}

// 送礼
const closeGiftModal = () => {
  showGiftModal.value = false
  selectedItem.value = {}
  giftMessage.value = ''
}

const confirmGift = async () => {
  if (gifting.value) return
  const token = getToken()
  if (!token) return

  gifting.value = true
  try {
    const res = await fetch('/api/inventory/gift', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({
        itemId: selectedItem.value.itemId,
        quantity: 1,
        message: giftMessage.value
      })
    })
    const data = await res.json()
    if (data.success) {
      showResult('success', '🎉', `送礼成功！${data.reward?.intimacyBonus ? `亲密+${data.reward.intimacyBonus} 心情+${data.reward.moodBonus}` : ''}`)
      closeGiftModal()
      await loadInventory()
      window.dispatchEvent(new CustomEvent('caishen:inventory-changed', { detail: { type: 'gift' } }))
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
  result.value = { show: true, type, icon, message }
  setTimeout(() => {
    result.value.show = false
  }, 3000)
}

// 页面加载
onMounted(async () => {
  await Promise.all([loadInventory(), loadEquipped()])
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

/* 装备区 */
.equipped-section {
  background: #fff;
  margin: 12px;
  padding: 12px;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.section-title {
  margin: 0 0 10px;
  font-size: 14px;
  color: #8B4513;
  font-weight: bold;
}

.equipped-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.equipped-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background: linear-gradient(135deg, #FFF8DC, #FFE4B5);
  border-radius: 8px;
  border: 1px solid #FFD700;
}

.eq-icon {
  font-size: 24px;
}

.eq-info {
  flex: 1;
}

.eq-name {
  font-size: 14px;
  font-weight: bold;
  color: #8B4513;
}

.eq-type {
  font-size: 11px;
  color: #999;
}

.unequip-btn {
  padding: 4px 10px;
  background: #fff;
  color: #FF8C00;
  border: 1px solid #FF8C00;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
}

.unequip-btn:hover {
  background: #FF8C00;
  color: #fff;
}

/* 分类标签 */
.category-tabs {
  display: flex;
  gap: 8px;
  padding: 0 12px 12px;
  overflow-x: auto;
  white-space: nowrap;
}

.cat-tab {
  padding: 6px 14px;
  background: #fff;
  border-radius: 20px;
  font-size: 13px;
  color: #666;
  cursor: pointer;
  border: 1px solid transparent;
  flex-shrink: 0;
}

.cat-tab.active {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #fff;
  font-weight: bold;
  border-color: #FFA500;
}

/* 道具网格 */
.item-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  padding: 0 12px;
}

.item-card {
  background: #fff;
  border-radius: 12px;
  padding: 14px;
  text-align: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  position: relative;
  border: 2px solid transparent;
  transition: all 0.2s;
}

.item-card:active {
  transform: scale(0.98);
}

.item-card.equipped {
  border-color: #FFD700;
  background: linear-gradient(135deg, #FFF8DC, #FFE4B5);
  box-shadow: 0 4px 12px rgba(255, 215, 0, 0.3);
}

.item-card.disabled {
  opacity: 0.5;
}

.item-image {
  font-size: 36px;
  margin-bottom: 6px;
}

.item-name {
  font-size: 13px;
  color: #333;
  margin-bottom: 4px;
}

.item-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11px;
}

.item-type {
  color: #999;
}

.quantity-badge {
  background: #FFD700;
  color: #fff;
  padding: 1px 6px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: bold;
}

.quantity-badge.zero {
  background: #999;
}

.equipped-mark, .gift-mark, .equip-mark {
  position: absolute;
  top: 6px;
  left: 6px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #fff;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 8px;
  font-weight: bold;
}

/* 卡片底部动作按钮行 */
.action-buttons {
  display: flex;
  gap: 4px;
  margin-top: 6px;
  justify-content: center;
  width: 100%;
}

.act-btn {
  flex: 1;
  padding: 4px 0;
  border: none;
  border-radius: 6px;
  font-size: 11px;
  color: white;
  font-weight: bold;
  cursor: pointer;
  transition: transform 0.1s, opacity 0.1s;
}

.act-btn:active {
  transform: scale(0.95);
}

.act-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.equip-btn {
  background: linear-gradient(135deg, #FF6B6B, #FF8E53);
}

.gift-btn {
  background: linear-gradient(135deg, #4CAF50, #45a049);
}

.feed-btn {
  background: linear-gradient(135deg, #9C27B0, #7B1FA2);
}

.action-mark {
  position: absolute;
  top: 6px;
  left: 6px;
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #fff;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 8px;
  font-weight: bold;
}

.gift-mark {
  background: linear-gradient(135deg, #52c41a, #389e0d);
}

.equip-mark {
  background: rgba(255, 255, 255, 0.85);
  color: #FF8C00;
  border: 1px solid #FF8C00;
  top: auto;
  bottom: 6px;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: 9px;
}

.empty-state, .loading {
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
  color: #fff;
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
  background: #fff;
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

.feed-hint {
  text-align: center;
  font-size: 12px;
  color: #999;
  margin: 10px 0;
}

.feed-effects {
  display: flex;
  justify-content: space-around;
  margin: 15px 0;
  padding: 10px;
  background: #FFF8DC;
  border-radius: 8px;
}

.effect-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.effect-icon {
  font-size: 24px;
}

.effect-label {
  font-size: 11px;
  color: #999;
}

.effect-value {
  font-size: 14px;
  font-weight: bold;
  color: #FF8C00;
}

.item-info {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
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
  border: none;
}

.cancel-btn {
  background: #F5F5F5;
  color: #666;
}

.confirm-btn {
  background: linear-gradient(135deg, #FFD700, #FFA500);
  color: #fff;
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
  background: rgba(0, 0, 0, 0.85);
  color: #fff;
  padding: 14px 24px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  gap: 10px;
  z-index: 2000;
  font-size: 14px;
  animation: fadeInOut 3s ease forwards;
}

.result-icon {
  font-size: 20px;
}

@keyframes fadeInOut {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
  10% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  90% { opacity: 1; }
  100% { opacity: 0; }
}
</style>
