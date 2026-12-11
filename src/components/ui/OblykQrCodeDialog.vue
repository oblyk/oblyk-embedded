<template>
  <v-dialog
    v-model="dialog"
    max-width="400"
    persistent
  >
    <v-card loading>
      <template #loader>
        <v-progress-linear color="#6200EA" :model-value="progressToClose" />
      </template>
      <v-card-title class="font-weight-medium d-flex align-center mt-1">
        <svg-icon class="mr-2" :path="oblykLogo" size="30" />
        Oblyk
      </v-card-title>
      <v-card-text class="py-1">
        <p class="text-center font-weight-medium">
          {{ message }}
        </p>
        <div class="d-flex justify-center">
          <div class="border rounded-lg pa-5 pb-4 text-center bg-white">
            <qrcode-vue size="200" :value="url" />
          </div>
        </div>
        <p v-if="features.length > 0" class="text-center">
          <v-chip
            v-for="feature in features"
            :key="feature.text"
            class="ma-1"
            :prepend-icon="feature.icon"
          >
            {{ feature.text }}
          </v-chip>
        </p>
      </v-card-text>
      <v-card-actions>
        <v-btn
          class="font-weight-medium"
          :text="$t('actions.close')"
          variant="text"
          @click="closeDialog"
        />
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
  import QrcodeVue from 'qrcode.vue'
  import { onBeforeUnmount, ref } from 'vue'
  import { oblykLogo } from '@/assets/oblyk-icons/index.js'
  import SvgIcon from '@/components/ui/SvgIcon.vue'

  /**
   * @desc QR code dialog to an Oblyk page (kiosk: the visitor scans it with their phone)
   * Closes itself after 15 s (progress bar)
   */
  defineProps({
    // Absolute URL encoded in the QR code
    url: { type: String, required: true },
    message: { type: String, default: null },
    // Chips under the QR code: [{ icon, text }]
    features: { type: Array, default: () => [] },
  })

  const dialog = ref(false)
  const progressToClose = ref(100)
  let progressInterval = null

  function openDialog () {
    clearInterval(progressInterval)
    progressToClose.value = 100
    dialog.value = true
    progressInterval = setInterval(() => {
      progressToClose.value -= 1
      if (progressToClose.value <= 0) {
        closeDialog()
      }
    }, 150)
  }

  function closeDialog () {
    clearInterval(progressInterval)
    dialog.value = false
  }

  onBeforeUnmount(() => clearInterval(progressInterval))

  defineExpose({ openDialog, closeDialog })
</script>
