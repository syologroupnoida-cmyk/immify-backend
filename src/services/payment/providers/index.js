import { env } from '../../../config/env.js';
import * as stub from './stub.provider.js';
import * as razorpay from './razorpay.provider.js';

const providers = { STUB: stub, RAZORPAY: razorpay };

export const getPaymentProvider = (name = env.PAYMENT_PROVIDER) => providers[name];
