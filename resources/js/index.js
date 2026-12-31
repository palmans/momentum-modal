/**
 * Vue 3 client for backend-driven modals (`Inertia::modal()`), for Inertia 3.
 *
 * Based on the momentum-modal npm package by Boris Lepikhin (MIT), which only supports
 * Inertia 1 and 2: it sets its request headers through axios.
 */
import { http, router, usePage } from '@inertiajs/vue3'
import { computed, defineAsyncComponent, defineComponent, h, nextTick, ref, shallowRef, watch } from 'vue'

const page = usePage()
const modalData = computed(() => page.props?.modal)
const modalProps = computed(() => modalData.value?.props)

const show = ref(false)
const vnode = shallowRef(null)

let resolveComponent = null
let component = null
let componentName = null
let nonce = null

// Lets the backend keep the same modal and base page while the modal is open
const addModalHeaders = (config) => {
  if (!modalData.value) {
    return config
  }

  const headers = { ...config.headers, 'X-Inertia-Modal-Redirect': modalData.value.redirectURL ?? '' }

  if (config.method.toLowerCase() !== 'get') {
    headers['X-Inertia-Modal-Key'] = modalData.value.key
  }

  return { ...config, headers }
}

const close = () => {
  show.value = false
}

const update = () => {
  if (!modalData.value?.component) {
    return close()
  }

  if (modalData.value.nonce === nonce) {
    return
  }

  if (componentName !== modalData.value.component) {
    const name = modalData.value.component

    componentName = name
    component = defineAsyncComponent(() => resolveComponent(name))
  }

  nonce = modalData.value.nonce
  vnode.value = h(component, { key: modalData.value.key, ...modalProps.value })

  nextTick(() => show.value = true)
}

// Called once the closing transition has finished: return to the page behind the modal
const redirect = () => {
  const url = modalData.value?.redirectURL ?? modalData.value?.baseURL

  vnode.value = null

  if (url) {
    return router.visit(url, { preserveScroll: true, preserveState: true })
  }
}

export const modal = {
  install(app, { resolve }) {
    resolveComponent = resolve

    http.onRequest(addModalHeaders)

    // Going back to a modal in the browser history has to show it again
    if (typeof window !== 'undefined') {
      window.addEventListener('popstate', () => nonce = null)
    }

    watch(modalData, update, { deep: true, immediate: true })
  },
}

export const useModal = () => ({ show, vnode, close, redirect, props: modalProps })

export const Modal = defineComponent({
  setup: () => () => vnode.value,
})
