import { messageHistoryRepo } from "../repositories/messageHistoryRepo.js";
import { deliveryDetailRepo } from "../repositories/deliveryDetailRepo.js";
export const messageHistoryService = {
  getHistory: async (page, limit, sortBy, sortOrder) => {
    return messageHistoryRepo.getPaginated({ page, limit, sortBy, sortOrder });
  },
  getDeliveryDetail: async (campaignId) => {
    return deliveryDetailRepo.getByCampaign(campaignId);
  },
};
