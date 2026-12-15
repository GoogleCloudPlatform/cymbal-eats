/**
 * Copyright 2023 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

export const ORDER_TIMELINE_STEPS = [
  {
    step: 1,
    status: 'New',
    title: 'Order Placed',
    caption: 'We received your order and sent it to the kitchen.',
    icon: 'receipt_long'
  },
  {
    step: 2,
    status: 'Being prepared',
    title: 'Being Prepared',
    caption: 'Our kitchen is preparing your food.',
    icon: 'restaurant'
  },
  {
    step: 3,
    status: 'Ready for pickup',
    title: 'Ready for Pickup',
    caption: 'Your order is ready! Head to the pickup counter.',
    icon: 'shopping_bag'
  },
  {
    step: 4,
    status: 'Picked up',
    title: 'Picked Up',
    caption: 'Order completed. Enjoy your meal!',
    icon: 'check_circle'
  }
];

const STATUS_BADGE_MAP = {
  'New': { color: 'blue-7', icon: 'receipt_long', label: 'Order Placed' },
  'Being prepared': { color: 'orange-8', icon: 'restaurant', label: 'Being Prepared' },
  'Ready for pickup': { color: 'teal-7', icon: 'shopping_bag', label: 'Ready for Pickup' },
  'Picked up': { color: 'positive', icon: 'check_circle', label: 'Picked Up' },
  'Canceled': { color: 'negative', icon: 'cancel', label: 'Canceled' }
};

export function getStatusStepIndex(status) {
  const found = ORDER_TIMELINE_STEPS.find(s => s.status === status);
  return found ? found.step : -1;
}

export function getStatusBadge(status) {
  return STATUS_BADGE_MAP[status] || {
    color: 'grey-7',
    icon: 'help_outline',
    label: status || 'Unknown'
  };
}

export function toTimestampMillis(ts) {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  if (typeof ts._seconds === 'number') return ts._seconds * 1000;
  const parsed = Date.parse(ts);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function formatTimestamp(ts) {
  const millis = toTimestampMillis(ts);
  if (!millis) return '';
  return new Date(millis).toLocaleString();
}
