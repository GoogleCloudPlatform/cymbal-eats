<!--
 Copyright 2023 Google LLC

 Licensed under the Apache License, Version 2.0 (the "License");
 you may not use this file except in compliance with the License.
 You may obtain a copy of the License at

      http://www.apache.org/licenses/LICENSE-2.0

 Unless required by applicable law or agreed to in writing, software
 distributed under the License is distributed on an "AS IS" BASIS,
 WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 See the License for the specific language governing permissions and
 limitations under the License.
-->

<template>
  <q-layout view="hhh lpr fff">
    <q-header elevated>
      <Toolbar/>
    </q-header>

    <q-page-container>
      <div class="rewards-container q-pa-md q-gutter-md">

        <div class="row q-col-gutter-md">
          <div class="col-12 col-sm-6">
            <q-card flat bordered>
              <q-card-section class="row items-center justify-between">
                <div>
                  <div class="text-overline text-grey-7">Total Orders</div>
                  <div class="text-h4">{{ sortedOrders.length }}</div>
                </div>
                <q-icon name="receipt_long" size="40px" color="primary" />
              </q-card-section>
            </q-card>
          </div>
          <div class="col-12 col-sm-6">
            <q-card flat bordered>
              <q-card-section class="row items-center justify-between">
                <div>
                  <div class="text-overline text-grey-7">Reward Points</div>
                  <div class="text-h4">{{ totalRewardPoints }}</div>
                </div>
                <q-icon name="stars" size="40px" color="amber-8" />
              </q-card-section>
            </q-card>
          </div>
        </div>

        <q-card v-if="!isLoading && sortedOrders.length === 0" flat bordered>
          <q-card-section class="text-center q-pa-xl">
            <q-icon name="fastfood" size="48px" color="grey-5" class="q-mb-sm" />
            <div class="text-h6 text-grey-8">No orders yet</div>
            <div class="text-body2 text-grey-6 q-mb-md">
              Place your first order to start tracking it live and earning reward points.
            </div>
            <q-btn
              color="primary"
              label="Explore Menu"
              icon="restaurant_menu"
              @click="router.push('/carousel')"
            />
          </q-card-section>
        </q-card>

        <q-markup-table v-else flat bordered>
          <thead>
            <tr>
              <th class="text-left">Order</th>
              <th class="text-left">Status</th>
              <th class="text-left">Items</th>
              <th class="text-right">Amount</th>
              <th class="text-right">Points</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="order in sortedOrders" :key="order.orderNumber">
              <td>
                <div class="text-weight-medium">
                  #{{ order.orderNumber }}
                </div>
                <div v-if="order.placedAt" class="text-caption text-grey-7">
                  {{ formatTimestamp(order.placedAt) }}
                </div>
              </td>
              <td>
                <q-badge :color="getStatusBadge(order.status).color" class="q-pa-xs">
                  <q-icon :name="getStatusBadge(order.status).icon" size="14px" class="q-mr-xs" />
                  {{ getStatusBadge(order.status).label }}
                </q-badge>
              </td>
              <td>
                <span class="text-body2 text-grey-8">
                  {{ formatItemsSummary(order.orderItems) }}
                </span>
              </td>
              <td class="text-right">
                {{ makeDollarAmount(order.totalAmount, order.orderItems) }}
              </td>
              <td class="text-right">
                {{ order.rewardPoints ?? 0 }}
              </td>
              <td class="text-right">
                <div class="row justify-end q-gutter-xs no-wrap">
                  <q-btn
                    dense
                    flat
                    color="primary"
                    icon="visibility"
                    label="Track"
                    @click="trackOrder(order.orderNumber)"
                  />
                  <q-btn
                    dense
                    unelevated
                    color="primary"
                    icon="replay"
                    label="Order Again"
                    :disable="!order.orderItems || order.orderItems.length === 0"
                    :loading="reorderingOrderNumber === order.orderNumber"
                    @click="orderAgain(order)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </q-markup-table>

      </div>
    </q-page-container>
  </q-layout>
</template>

<script setup>

  import { ref, computed, onMounted } from 'vue';
  import { useStore } from 'vuex';
  import { useRouter } from 'vue-router';
  import { useQuasar } from 'quasar';
  import {
    getStatusBadge,
    formatTimestamp,
    toTimestampMillis
  } from '../utils/orderStatus.js';
  import Toolbar from '../components/Toolbar.vue';

  const store = useStore();
  const router = useRouter();
  const $q = useQuasar();

  const isLoading = ref(true);
  const reorderingOrderNumber = ref(null);

  const sortedOrders = computed(() => {
    const list = Array.isArray(store.state.orders) ? [...store.state.orders] : [];
    return list.sort((a, b) => toTimestampMillis(b.placedAt) - toTimestampMillis(a.placedAt));
  });

  const totalRewardPoints = computed(() => {
    return sortedOrders.value.reduce((sum, order) => {
      const pts = Number(order.rewardPoints);
      return sum + (Number.isFinite(pts) ? pts : 0);
    }, 0);
  });

  onMounted(async () => {
    try {
      await store.dispatch('loadOrders');
    } catch (error) {
      console.error('Failed to load orders:', error);
      $q.notify({
        type: 'negative',
        message: 'Unable to load your order history right now.'
      });
    } finally {
      isLoading.value = false;
    }
  });

  function makeDollarAmount(amount, orderItems) {
    if (typeof amount === 'number' && !Number.isNaN(amount)) {
      return '$' + amount.toFixed(2);
    }
    if (Array.isArray(orderItems) && orderItems.length > 0) {
      const calculated = orderItems.reduce((sum, item) => {
        const price = Number(item.itemPrice) || 0;
        const qty = Number(item.quantity) > 0 ? Number(item.quantity) : 1;
        return sum + price * qty;
      }, 0);
      return '$' + calculated.toFixed(2);
    }
    return '$0.00';
  }

  function formatItemsSummary(orderItems) {
    if (!Array.isArray(orderItems) || orderItems.length === 0) {
      return '—';
    }
    const names = orderItems.map(item => item.itemName).filter(Boolean);
    if (names.length <= 2) {
      return names.join(', ');
    }
    return `${names.slice(0, 2).join(', ')} +${names.length - 2} more`;
  }

  function trackOrder(orderNumber) {
    router.push(`/order-status/${orderNumber}`);
  }

  async function orderAgain(order) {
    reorderingOrderNumber.value = order.orderNumber;
    try {
      const { addedItems, unavailableItems } = await store.dispatch('reorderItems', order.orderItems);

      if (addedItems.length === 0) {
        $q.notify({
          type: 'warning',
          message: `None of the items from order #${order.orderNumber} are currently in stock.`
        });
        return;
      }

      if (unavailableItems.length > 0) {
        $q.notify({
          type: 'warning',
          message: `Added available items to your cart. Out of stock: ${unavailableItems.join(', ')}.`
        });
      } else {
        $q.notify({
          type: 'positive',
          message: `Items from order #${order.orderNumber} added to your cart!`
        });
      }

      router.push('/edit-order');
    } catch (error) {
      console.error('Failed to reorder:', error);
      $q.notify({
        type: 'negative',
        message: 'Could not reload items right now. Please try again.'
      });
    } finally {
      reorderingOrderNumber.value = null;
    }
  }

</script>

<style lang="sass" scoped>
  .rewards-container
    max-width: 1000px
    margin: 0 auto
</style>
