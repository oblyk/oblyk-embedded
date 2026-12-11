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
  <oblyk-qr-code-dialog
    ref="qrCodeDialog"
    :features="features ?? defaultFeatures"
    :message="message ?? $t('getGymOnPhone', { name: title })"
    :url="absoluteUrl"
  />
</template>

<script setup>
  import { computed, useTemplateRef } from 'vue'
  import { useI18n } from 'vue-i18n'
  import { useRoute } from 'vue-router'
  import { oblykLogo } from '@/assets/oblyk-icons/index.js'
  import OblykLogoName from '@/components/ui/OblykLogoName.vue'
  import OblykQrCodeDialog from '@/components/ui/OblykQrCodeDialog.vue'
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

  const qrCodeDialog = useTemplateRef('qrCodeDialog')

  function openDialog () {
    qrCodeDialog.value?.openDialog()
  }

  function closeDialog () {
    qrCodeDialog.value?.closeDialog()
  }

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
