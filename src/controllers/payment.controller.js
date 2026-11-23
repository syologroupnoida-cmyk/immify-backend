import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as paymentService from '../services/payment/index.js';

const ok = (res, message, data, statusCode = 200) => sendSuccess(res, { statusCode, message, data });

export const listCreditPacks = asyncHandler(async (_req, res) => ok(res, 'Credit packs retrieved.', await paymentService.listCreditPacks()));
export const checkoutCredits = asyncHandler(async (req, res) => ok(res, 'Credit checkout created.', await paymentService.checkoutCredits({ vendorUserId: req.user.id, payload: req.body }), 201));
export const listMyOrders = asyncHandler(async (req, res) => ok(res, 'Payment orders retrieved.', await paymentService.listMyOrders(req.user.id)));
export const getMyOrder = asyncHandler(async (req, res) => ok(res, 'Payment order retrieved.', await paymentService.getMyOrder({ buyerUserId: req.user.id, orderId: req.params.orderId })));
export const retryOrder = asyncHandler(async (req, res) => ok(res, 'Payment retry created.', await paymentService.retryOrder({ buyerUserId: req.user.id, orderId: req.params.orderId }), 201));
export const verifyCheckout = asyncHandler(async (req, res) => ok(res, 'Payment verified and fulfilled.', await paymentService.verifyCheckout({ buyerUserId: req.user.id, orderId: req.params.orderId, payload: req.body })));
export const webhook = asyncHandler(async (req, res) => ok(res, 'Webhook accepted.', await paymentService.handleWebhook({
  providerName: req.params.provider,
  rawBody: req.rawBody,
  signature: req.get('x-razorpay-signature') || req.get('x-payment-signature'),
  providerEventId: req.get('x-razorpay-event-id'),
  payload: req.body,
})));

export const listAdminCreditPacks = asyncHandler(async (_req, res) => ok(res, 'Credit packs retrieved.', await paymentService.listAdminCreditPacks()));
export const getAdminCreditPack = asyncHandler(async (req, res) => ok(res, 'Credit pack retrieved.', await paymentService.getAdminCreditPack(req.params.creditPackId)));
export const createCreditPack = asyncHandler(async (req, res) => ok(res, 'Credit pack created.', await paymentService.createCreditPack(req.body), 201));
export const updateCreditPack = asyncHandler(async (req, res) => ok(res, 'Credit pack updated.', await paymentService.updateCreditPack({ id: req.params.creditPackId, payload: req.body })));
export const deactivateCreditPack = asyncHandler(async (req, res) => ok(res, 'Credit pack deactivated.', await paymentService.deactivateCreditPack(req.params.creditPackId)));
