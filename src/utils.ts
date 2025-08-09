import { createResource, Resource } from 'solid-js'

const decoder = new TextDecoder()

export function createReadableStream() {
  let controller: ReadableStreamDefaultController = null!
  const stream = new ReadableStream({
    start(_controller) {
      controller = _controller
    },
  })
  return { stream, controller }
}

export async function listen<T>(stream: ReadableStream<T>, callback: (value: T) => void) {
  const reader = stream.getReader()
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    callback(value)
  }
}

export async function text(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader()
  let result = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    result += decoder.decode(value)
  }
  return result
}

export function createServiceWorker<T>(
  name: string,
  callback: (registration: ServiceWorkerRegistration) => T | Promise<T>,
): Resource<T>
export function createServiceWorker(name: string): Resource<true>
export function createServiceWorker<T>(
  name: string,
  callback?: (registration: ServiceWorkerRegistration) => T | Promise<T>,
) {
  const [result] = createResource(() => {
    if ('serviceWorker' in navigator) {
      const { promise, resolve } = Promise.withResolvers<T>()
      window.addEventListener('load', async () => {
        try {
          const registration = await navigator.serviceWorker.register(name, { type: 'module' })
          console.log('Successful registration', registration)

          const result = (await callback?.(registration)) ?? true
          resolve(result)
        } catch (err) {
          console.log('ServiceWorker registration failed:', err)
        }
      })
      return promise
    }
  })
  return result
}
