<template>
  <div
    class="oblyk-video rounded-lg"
    :style="{ aspectRatio }"
  >
    <!-- Blurred thumbnail behind the video: fills the empty sides (portrait videos) and keeps the white controls readable -->
    <!-- (shown once the thumbnail is loaded; until then, light semi-transparent grey background) -->
    <div
      v-if="video.thumbnail_url"
      class="oblyk-video-backdrop"
      :class="{ '--loaded': thumbnailLoaded }"
      :style="{ backgroundImage: `url('${video.thumbnail_url}')` }"
    />
    <v-img
      v-if="thumbnail"
      class="oblyk-video-thumbnail"
      :src="video.thumbnail_url"
      @error="thumbnailLoaded = true"
      @load="onThumbnailLoad"
    >
      <template #placeholder>
        <div class="d-flex align-center justify-center fill-height">
          <v-progress-circular color="grey" indeterminate />
        </div>
      </template>
    </v-img>
    <video
      ref="videoPlayer"
      class="oblyk-video-player"
      :class="thumbnail ? 'd-none' : null"
      :controls="fullScreen"
      :muted="muted"
      playsinline
      :poster="thumbnail ? null : video.thumbnail_url"
      preload="none"
      @canplay="loading = false"
      @click="pauseVideo"
      @durationchange="onDurationChange"
      @ended="endedVideo"
      @loadedmetadata="onVideoMetadata"
      @timeupdate="timeUpdate"
      @waiting="loading = true"
      @webkitendfullscreen="fullScreen = false"
    >
      <source
        :src="video.oblyk_video.path"
        :type="video.oblyk_video.content_type"
      >
      <p>
        {{ $t('components.video.notSupportVideo') }}
      </p>
    </video>
    <v-slide-y-transition>
      <div
        v-if="(!play || ended) && (thumbnailLoaded || !thumbnail)"
        class="oblyk-video-middle-container"
      >
        <v-btn
          v-if="!ended"
          class="oblyk-video-play-btn text-white"
          elevation="0"
          icon
          x-large
          @click="playVideo"
        >
          <v-icon large>
            mdi-play
          </v-icon>
        </v-btn>
        <div v-if="ended">
          <v-btn
            class="oblyk-video-replay-btn text-white"
            elevation="0"
            text
            @click="replayVideo"
          >
            <v-icon left>
              mdi-replay
            </v-icon>
            {{ $t('actions.replay') }}
          </v-btn>
        </div>
      </div>
    </v-slide-y-transition>
    <div class="oblyk-video-controls d-flex align-center">
      <animate-oblyk-logo
        :animate="loading"
        color="rgb(255,255,255)"
      />
      <v-spacer />
      <v-btn
        class="text-white"
        icon
        variant="text"
        @click="muted = !muted"
      >
        <v-icon>
          {{ muted ? 'mdi-volume-off' : 'mdi-volume-high' }}
        </v-icon>
      </v-btn>
      <v-btn
        class="text-white"
        icon
        variant="text"
        @click="fullScreenVideo"
      >
        <v-icon>
          {{ 'mdi-arrow-expand' }}
        </v-icon>
      </v-btn>
    </div>
    <div
      v-if="currentTime !== 0 && duration"
      class="video-progress-container"
      @click.stop="seek"
    >
      <div
        class="video-progress-bar"
        :style="`width: ${currentTime / duration * 100}%`"
      />
    </div>
    <v-chip
      v-if="workInProgress"
      class="oblyk-video-work-in-progress"
      color="rgba(0,0,0,0.5)"
    >
      {{ $t('components.video.workInProgress') }}
    </v-chip>
  </div>
</template>

<script setup>
  import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
  import AnimateOblykLogo from '@/components/ui/AnimateOblykLogo.vue'

  const props = defineProps({ video: Object, rounded: Boolean })

  const thumbnail = ref(true)
  const play = ref(false)
  const fullScreen = ref(false)
  const currentTime = ref(0)
  const duration = ref(null)
  const muted = ref(true)
  const ended = ref(false)
  const loading = ref(false)
  const videoPlayer = useTemplateRef('videoPlayer')
  const workInProgress = ref(false)
  const aspectRatio = ref('4 / 3')
  let hasMetadataRatio = false
  const thumbnailLoaded = ref(!props.video.thumbnail_url)

  onMounted(() => {
    initVideoPlayer()
    document.addEventListener('fullscreenchange', onFullscreenChange)
  })

  onBeforeUnmount(() => {
    document.removeEventListener('fullscreenchange', onFullscreenChange)
  })

  function initVideoPlayer () {
    if ([undefined, null].includes(props.video.video_metadata)) {
      workInProgress.value = true
      aspectRatio.value = ' 4 / 3'
      duration.value = null
    } else {
      if (props.video.video_metadata.width === undefined || props.video.video_metadata.height === undefined) {
        aspectRatio.value = '4 / 3'
      } else {
        const ratio = props.video.video_metadata.width / props.video.video_metadata.height
        aspectRatio.value = [ratio, '1'].join(' / ')
        hasMetadataRatio = true
      }
      if (props.video.video_metadata.duration !== undefined) {
        duration.value = props.video.video_metadata.duration
      }
    }
  }

  // No dimensions in the metadata: use the real size of the thumbnail, then of the video
  function setRatioFromSize (width, height) {
    if (!hasMetadataRatio && width > 0 && height > 0) {
      aspectRatio.value = `${width} / ${height}`
    }
  }

  function onThumbnailLoad () {
    thumbnailLoaded.value = true
    const image = new Image()
    image.addEventListener('load', () => setRatioFromSize(image.naturalWidth, image.naturalHeight))
    image.src = props.video.thumbnail_url
  }

  function onVideoMetadata () {
    setRatioFromSize(videoPlayer.value.videoWidth, videoPlayer.value.videoHeight)
  }

  // Duration not always in the metadata: take it from the video once loaded (needed by the progress bar)
  function onDurationChange () {
    const videoDuration = videoPlayer.value.duration
    if (Number.isFinite(videoDuration) && videoDuration > 0) {
      duration.value = videoDuration
    }
  }

  // Native controls only while the video is really in full screen
  function onFullscreenChange () {
    fullScreen.value = document.fullscreenElement === videoPlayer.value
  }

  function playVideo () {
    thumbnail.value = false
    videoPlayer.value.play()
    ended.value = false
    play.value = true
  }

  function pauseVideo () {
    videoPlayer.value.pause()
    play.value = false
  }

  function endedVideo () {
    ended.value = true
  }

  function replayVideo () {
    videoPlayer.value.currentTime = 0
    playVideo()
  }

  function fullScreenVideo () {
    const player = videoPlayer.value
    if (player.requestFullscreen) {
      player.requestFullscreen()
        .then(() => {
          fullScreen.value = true
        })
        .catch(() => {
          fullScreen.value = false
        })
    } else if (player.webkitEnterFullscreen) {
      // iPhone: native full screen player only
      fullScreen.value = true
      player.webkitEnterFullscreen()
    }
  }

  function timeUpdate () {
    currentTime.value = videoPlayer.value.currentTime
    loading.value = false
    ended.value = false
  }

  function seek (event) {
    const bar = event.currentTarget
    const ratio = event.offsetX / bar.offsetWidth
    videoPlayer.value.currentTime = ratio * duration.value
  }
</script>

<style lang="scss">
.oblyk-video {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  width: 100%;
  // Portrait videos: limited height, the blurred backdrop fills the sides
  max-height: min(70vh, 560px);
  // Before the blurred thumbnail: slightly darkens white (light theme), slightly lightens black (dark theme)
  background-color: rgba(128, 128, 128, 0.2);
  color: white;
  .oblyk-video-backdrop {
    position: absolute;
    inset: 0;
    z-index: -1;
    background-position: center;
    background-size: cover;
    filter: blur(28px) brightness(0.55) saturate(1.3);
    transform: scale(1.3);
    opacity: 0;
    transition: opacity 0.3s ease;
    &.--loaded {
      opacity: 1;
    }
  }
  .oblyk-video-thumbnail,
  .oblyk-video-player {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .oblyk-video-player {
    object-fit: contain;
  }
  .oblyk-video-middle-container {
    position: absolute;
    top: 50%;
    width: 100%;
    text-align: center;
    transform: translateY(-50%);
    .oblyk-video-play-btn,
    .oblyk-video-replay-btn {
      background-color: rgba(0, 0, 0, 0.4);
      backdrop-filter: blur(6px);
    }
  }
  .oblyk-video-info {
    position: absolute;
    bottom: 0;
    width: 100%;
    padding: 0 5px 5px;
    .v-chip {
      background-color: rgba(0, 0, 0, 0.5);
    }
  }
  .oblyk-video-work-in-progress {
    position: absolute;
    top: 5px;
    left: 5px;
  }
  .oblyk-video-controls {
    position: absolute;
    bottom: 0;
    width: 100%;
    padding: 24px 5px 5px;
    // Keeps the white icons readable on light images
    background: linear-gradient(to top, rgba(0, 0, 0, 0.55), transparent);
    pointer-events: none;
    > * {
      pointer-events: auto;
    }
  }
  .video-progress-container {
    position: absolute;
    bottom: 0;
    width: 100%;
    padding-top: 10px;
    .video-progress-bar {
      border-radius: 2px;
      height: 3px;
      background-color: rgba(209, 196, 233, 0.7); // #D1C4E9, semi-transparent
    }
  }
}
</style>
