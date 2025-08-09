/// <reference lib="webworker" />

import { createReadableStream, text } from './src/utils'

declare const self: ServiceWorkerGlobalScope

let fs: Record<string, { type: string; content: string }> = {}
let controller: ReadableStreamDefaultController

async function handleFswRequest(event: FetchEvent) {
  if (!event.request.body) {
    return event.respondWith(new Response(null, { status: 400 }))
  }
  try {
    const json = JSON.parse(await text(event.request.body))
    fs = { ...json }
    controller?.enqueue(new Uint8Array(1))
    return event.respondWith(new Response('success', { status: 200 }))
  } catch (error) {
    console.error(error)
    return event.respondWith(new Response(null, { status: 500 }))
  }
}

function handleHmrRequest(event: FetchEvent) {
  const { stream, controller: _controller } = createReadableStream()
  controller = _controller
  return event.respondWith(new Response(stream))
}

self.addEventListener('fetch', async event => {
  const { pathname } = new URL(event.request.url)

  if (pathname.startsWith('/fsw')) {
    switch (pathname) {
      case '/fsw':
        return handleFswRequest(event)

      case '/fsw-hmr':
        return handleHmrRequest(event)

      default: {
        const path = pathname.replace('/fsw', '')
        const file = fs[path]

        if (file) {
          return event.respondWith(
            new Response(file.content, {
              headers: { 'Content-Type': file.type },
            }),
          )
        }
      }
    }
  }

  event.respondWith(
    caches.match(event.request).then(response => {
      if (response) {
        return response
      }
      return fetch(event.request)
    }),
  )
})

export {}
