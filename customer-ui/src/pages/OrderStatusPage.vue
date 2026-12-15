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
      <div class="order-status-container q-pa-md q-gutter-md">

        <q-card flat bordered>
          <q-card-section class="row items-center justify-between q-col-gutter-sm">
            <div>
              <div class="text-overline text-grey-7">
                Live Order Tracking
              </div>
              <div class="text-h5">
                Order #{{ orderNumber }}
              </div>
              <div v-if="lastUpdatedLabel" class="text-caption text-grey-7">
                Last updated: {{ lastUpdatedLabel }}
              </div>
            </div>
            <div>
              <q-badge
                v-if="status"
                :color="statusBadge.color"
                class="q-pa-sm text-subtitle2"
              >
                <q-icon :name="statusBadge.icon" size="18px" class="q-mr-xs" />
                {{ statusBadge.label }}
              </q-badge>
            </div>
          </q-card-section>

          <q-separator />

          <q-card-section v-if="isLoading" class="row items-center justify-center q-pa-lg">
            <q-spinner color="primary" size="2em" class="q-mr-sm" />
            <span class="text-grey-7">Loading order status...</span>
          </q-card-section>

          <q-card-section v-else-if="orderNotFound">
            <q-banner rounded class="bg-orange-1 text-orange-10">
              <template v-slot:avatar>
                <q-icon name="warning" color="orange-8" />
              </template>
              We couldn't find order #{{ orderNumber }}. Please double-check your order number.
            </q-banner>
          </q-card-section>

          <q-card-section v-else-if="status === 'Canceled'">
            <q-banner rounded class="bg-red-1 text-red-10">
              <template v-slot:avatar>
                <q-icon name="cancel" color="negative" />
              </template>
              This order was canceled. If you were charged, a refund will be processed automatically.
            </q-banner>
          </q-card-section>

          <q-card-section v-else>
            <q-stepper
              :model-value="currentStep"
              :vertical="$q.screen.lt.sm"
              flat
              animated
              alternative-labels
              active-color="primary"
              done-color="positive"
              inactive-color="grey-5"
            >
              <q-step
                v-for="stepItem in timelineSteps"
                :key="stepItem.status"
                :name="stepItem.step"
                :title="stepItem.title"
                :icon="stepItem.icon"
                done-icon="check"
                :done="currentStep > stepItem.step || (currentStep === timelineSteps.length && stepItem.step === timelineSteps.length)"
              >
                <div class="text-body2 text-grey-8">
                  {{ stepItem.caption }}
                </div>
              </q-step>
            </q-stepper>
          </q-card-section>
        </q-card>

        <q-card v-if="!orderNotFound" flat bordered>
          <q-card-section>
            <div class="text-h6 q-mb-sm">
              Order Items
            </div>
            <OrderView
              :items="orderItems"
              :allowdelete="false"
            />
          </q-card-section>
        </q-card>

        <div class="row items-center justify-between q-gutter-sm">
          <div class="row q-gutter-sm">
            <q-btn
              outline
              color="primary"
              icon="restaurant_menu"
              label="Back to Menu"
              @click="goToMenu"
            />
            <q-btn
              v-if="store.getters.userIsLoggedIn"
              flat
              color="primary"
              icon="history"
              label="My Orders & Rewards"
              @click="goToOrders"
            />
          </div>

          <q-btn
            v-if="orderItems.length > 0"
            color="primary"
            icon="replay"
            label="Order Again"
            :loading="isReordering"
            @click="orderAgain"
          />
        </div>

      </div>
    </q-page-container>
  </q-layout>
</template>

<script setup>

  import { ref, computed, onMounted, onUnmounted } from 'vue';
  import { useStore } from 'vuex';
  import { useRouter, useRoute } from 'vue-router';
  import { useQuasar } from 'quasar';
  import { doc, onSnapshot } from 'firebase/firestore';
  import * as Firebase from '../utils/Firebase.js';
  import {
    ORDER_TIMELINE_STEPS,
    getStatusStepIndex,
    getStatusBadge,
    formatTimestamp
  } from '../utils/orderStatus.js';
  import OrderView from '../components/OrderView.vue';
  import Toolbar from '../components/Toolbar.vue';

  const store = useStore();
  const router = useRouter();
  const route = useRoute();
  const $q = useQuasar();

  const timelineSteps = ORDER_TIMELINE_STEPS;
  const orderNumber = ref(route.params.orderNumber);
  const orderItems = ref([]);
  const status = ref('');
  const statusUpdatedAt = ref(null);
  const placedAt = ref(null);
  const isLoading = ref(true);
  const orderNotFound = ref(false);
  const isReordering = ref(false);

  let unsubscribe = null;

  const currentStep = computed(() => {
    const idx = getStatusStepIndex(status.value);
    return idx > 0 ? idx : 1;
  });

  const statusBadge = computed(() => getStatusBadge(status.value));

  const lastUpdatedLabel = computed(() => {
    return formatTimestamp(statusUpdatedAt.value || placedAt.value);
  });

  onMounted(async () => {
    try {
      const db = await Firebase.getDb();
      unsubscribe = onSnapshot(
        doc(db, 'orders', String(orderNumber.value)),
        (docSnap) => {
          isLoading.value = false;
          if (!docSnap.exists()) {
            orderNotFound.value = true;
            return;
          }
          orderNotFound.value = false;
          const order = docSnap.data();
          orderItems.value = Array.isArray(order.orderItems) ? order.orderItems : [];
          status.value = order.status || 'New';
          statusUpdatedAt.value = order.statusUpdatedAt || null;
          placedAt.value = order.placedAt || null;
        },
        (error) => {
          console.error('Error listening to order status:', error);
          isLoading.value = false;
          $q.notify({
            type: 'negative',
            message: 'Unable to load live order updates right now.'
          });
        }
      );
    } catch (error) {
      console.error('Error initializing order tracking:', error);
      isLoading.value = false;
    }
  });

  onUnmounted(() => {
    if (typeof unsubscribe === 'function') {
      unsubscribe();
    }
  });

  function goToMenu() {
    router.push('/carousel');
  }

  function goToOrders() {
    router.push('/rewards');
  }

  async function orderAgain() {
    isReordering.value = true;
    try {
      const { addedItems, unavailableItems } = await store.dispatch('reorderItems', orderItems.value);

      if (addedItems.length === 0) {
        $q.notify({
          type: 'warning',
          message: 'None of the items from this order are currently available in stock.'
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
          message: 'All items from your previous order were added to the cart!'
        });
      }

      router.push('/edit-order');
    } catch (error) {
      console.error('Failed to reorder items:', error);
      $q.notify({
        type: 'negative',
        message: 'Could not reload items right now. Please try again.'
      });
    } finally {
      isReordering.value = false;
    }
  }

</script>

<style lang="sass" scoped>
  .order-status-container
    max-width: 900px
    margin: 0 auto
</style>
