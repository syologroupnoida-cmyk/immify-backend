import * as subscriptionService from '../subscription/index.js';

const nextStepFor = (kycStatus) => {
  if (kycStatus === 'APPROVED') return 'DASHBOARD';
  if (kycStatus === 'REJECTED') return 'RESUBMIT_KYC';
  if (kycStatus === 'SUBMITTED') return 'AWAITING_APPROVAL';
  return 'COMPLETE_KYC';
};

export const getDashboardContext = async ({ vendorUserId, accessState }) => {
  const entitlements = await subscriptionService.getMyEntitlements(vendorUserId);
  const kycApproved = accessState.kycStatus === 'APPROVED';
  const hasSubscription = entitlements.hasActiveSubscription;
  const remainingPackages = entitlements.usage?.remainingPackages ?? 0;
  const hasPackageSlot = remainingPackages === null || remainingPackages > 0;
  const blockers = [];

  if (!kycApproved) {
    blockers.push({
      code: 'KYC_APPROVAL_REQUIRED',
      message: 'Complete your KYC and wait for admin approval.',
      nextStep: nextStepFor(accessState.kycStatus),
    });
  }
  if (!hasSubscription) {
    blockers.push({
      code: 'SUBSCRIPTION_REQUIRED',
      message: 'Purchase a subscription plan to create services.',
      nextStep: 'BUY_SUBSCRIPTION',
    });
  } else if (!hasPackageSlot) {
    blockers.push({
      code: 'SERVICE_LIMIT_REACHED',
      message: 'Your public service listing limit has been reached.',
      nextStep: 'UPGRADE_SUBSCRIPTION',
    });
  }

  return {
    account: {
      isActive: accessState.user.isActive,
      vendorType: accessState.vendorType,
    },
    kyc: {
      status: accessState.kycStatus,
      isApproved: kycApproved,
      nextStep: nextStepFor(accessState.kycStatus),
    },
    subscription: entitlements,
    wallet: {
      creditBalance: accessState.creditBalance,
    },
    permissions: {
      canCreateService: kycApproved && hasSubscription,
      canPublishService: kycApproved && hasSubscription && hasPackageSlot,
      canPurchaseLeads: kycApproved,
      canCreateJob: kycApproved && hasSubscription
        && entitlements.subscription.jobPortalAccess
        && (entitlements.usage.remainingJobPosts === null || entitlements.usage.remainingJobPosts > 0),
    },
    blockers,
  };
};
