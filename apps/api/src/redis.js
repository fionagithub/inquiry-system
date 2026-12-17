import Redis from 'ioredis'

// Redis 连接失败不阻断主流程，仅降级为无缓存
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379'
let redis = null

if (process.env.REDIS_URL) {
  try {
    const client = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      lazyConnect: true,
      retryStrategy: () => null, // 连接失败后不再重试
      reconnectOnError: () => false,
    })

    client.on('error', () => {
      if (redis) {
        redis = null
      }
    })

    client
      .connect()
      .then(() => {
        redis = client
        console.log('[redis] 已连接')
      })
      .catch(() => {
        console.warn('[redis] 连接失败，已降级为无缓存模式')
        redis = null
      })
  } catch {
    redis = null
  }
}

export { redis }
