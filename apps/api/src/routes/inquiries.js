import { Router } from 'express'
import { prisma } from '../prisma.js'
import { redis } from '../redis.js'

const router = Router()
const CACHE_KEY = 'inquiries:list'

// 客户提交询价
router.post('/', async (req, res, next) => {
  try {
    const { productName, spec, quantity, contact, remark } = req.body
    if (!productName || !String(productName).trim()) {
      return res.status(400).json({ message: '产品名称不能为空' })
    }
    const inquiry = await prisma.inquiry.create({
      data: {
        productName: String(productName).trim(),
        spec: spec || null,
        quantity: quantity ? Number(quantity) : null,
        contact: contact || null,
        remark: remark || null,
      },
    })
    if (redis) redis.del(CACHE_KEY).catch(() => {})
    res.status(201).json(inquiry)
  } catch (err) {
    next(err)
  }
})

// 查询询价列表（客户看报价 / 后台看全部）
router.get('/', async (req, res, next) => {
  try {
    if (redis) {
      const cached = await redis.get(CACHE_KEY).catch(() => null)
      if (cached) return res.json(JSON.parse(cached))
    }
    const list = await prisma.inquiry.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
    if (redis) {
      redis.set(CACHE_KEY, JSON.stringify(list), 'EX', 30).catch(() => {})
    }
    res.json(list)
  } catch (err) {
    next(err)
  }
})

// 后台填写报价
router.patch('/:id/quote', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const { price, quoteNote } = req.body
    if (price == null || Number.isNaN(Number(price))) {
      return res.status(400).json({ message: '报价金额不合法' })
    }
    const inquiry = await prisma.inquiry.update({
      where: { id },
      data: {
        price: Number(price),
        quoteNote: quoteNote || null,
        status: 'QUOTED',
      },
    })
    if (redis) redis.del(CACHE_KEY).catch(() => {})
    res.json(inquiry)
  } catch (err) {
    next(err)
  }
})

export default router
