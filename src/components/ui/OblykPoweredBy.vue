<template>
  <a
    class="oblyk-powered-by-link"
    :class="[linkClass, { '--white': white, '--icon-on-mobile': iconOnMobile }]"
    :href="mode === 'iframe' ? absoluteUrl : null"
    target="_blank"
    @click="mode !== 'iframe' ? openDialog() : null"
  >
    <oblyk-logo-name />
    <svg-icon
      class="oblyk-powered-by-icon"
      :color="white ? 'white' : 'currentColor'"
      :path="oblykLogo"
      size="28"
    />
  </a>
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
          {{ message ?? $t('getGymOnPhone', { name: title }) }}
        </p>
        <div class="d-flex justify-center">
          <div class="border rounded-lg pa-5 pb-4 text-center bg-white">
            <qrcode-vue size="200" :value="absoluteUrl" />
          </div>
        </div>
        <p class="text-center">
          <v-chip
            v-for="feature in features ?? defaultFeatures"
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
  import { computed, onBeforeUnmount, ref } from 'vue'
  import { useI18n } from 'vue-i18n'
  import { useRoute } from 'vue-router'
  import { oblykLogo } from '@/assets/oblyk-icons/index.js'
  import OblykLogoName from '@/components/ui/OblykLogoName.vue'
  import SvgIcon from '@/components/ui/SvgIcon.vue'
  import { oblykUrl } from '@/composables/useOblykUrl.js'

  const props = defineProps({
    url: { type: String, default: null },
    title: { type: String, default: null },
    // QR dialog text (default: "Retrouve {title} sur ton téléphone !")
    message: { type: String, default: null },
    // QR dialog chips: [{ icon, text }] (default: same chips as the gym page)
    features: { type: Array, default: null },
    white: { type: Boolean, default: false },
    linkClass: { type: String, default: null },
    // Mobile (< 800px): only the Oblyk icon, without the name
    iconOnMobile: { type: Boolean, default: false },
  })

  const route = useRoute()
  const { t } = useI18n()

  const defaultFeatures = computed(() => [
    { icon: 'mdi-bell-ring', text: t('stayUpDate') },
    { icon: 'mdi-check-all', text: t('trackYourProgress') },
    { icon: 'mdi-heart', text: t('shareOpinion') },
  ])
  const mode = computed(() => route.query.mode ?? 'iframe')
  const absoluteUrl = computed(() => oblykUrl(props.url))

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

<style lang="scss">
.oblyk-powered-by-link {
  border-color: rgba(150, 150, 150, 0.5);
  position: fixed;
  cursor: pointer;
  bottom: 8px;
  right: 8px;
  height: 19px;
  z-index: 600;
  &.--white .logo-nane-svg-container path {
    fill: white;
  }
  .oblyk-powered-by-icon {
    display: none;
  }
}

// SMARTPHONE
@media (max-width: 800px) {
  .oblyk-powered-by-link.--icon-on-mobile {
    height: auto;
    .logo-nane-svg-container {
      display: none;
    }
    .oblyk-powered-by-icon {
      display: block;
    }
  }
}
</style>
