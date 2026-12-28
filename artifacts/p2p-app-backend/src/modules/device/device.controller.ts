import { Request, Response } from "express";
import {
  getUserDevicesService,
  pairDeviceService,
  updateDeviceStatusService,
  unpairDeviceService,
  getDeviceMetricsService,
  saveDeviceMetricsService,
} from "./device.service";
import { DeviceError } from "./device.validation";
import sendResponse from "../../utils/sendResponse";
import { IUserPayload } from "../../middlewares/roleGuard";

/** Only DeviceError messages reach the client; anything else is reported generically. */
const handle = (
  statusCode: number,
  message: string,
  operation: (req: Request, userId: string) => Promise<unknown>,
) => async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = ((req as any).user as IUserPayload)?.id;
    if (!userId) throw new DeviceError(401, "Please sign in again");
    const data = await operation(req, userId);
    sendResponse(res, { statusCode, success: true, message, data: data ?? null });
  } catch (err: any) {
    const known = err instanceof DeviceError;
    if (!known) console.error("[Devices] request failed:", err?.name);
    sendResponse(res, {
      statusCode: known ? err.status : 500,
      success: false,
      message: known ? err.message : "Request failed",
      data: null,
    });
  }
};

export const getUserDevices = handle(200, "Devices retrieved successfully",
  (_req, userId) => getUserDevicesService(userId));

export const pairDevice = handle(201, "Device paired successfully",
  (req, userId) => pairDeviceService(userId, req.body));

export const updateDeviceStatus = handle(200, "Device status updated successfully", async (req, userId) => {
  const device = await updateDeviceStatusService(userId, String(req.params.deviceId), req.body);
  return { _id: device._id, isConnected: device.isConnected };
});

export const unpairDevice = handle(200, "Device removed successfully",
  async (req, userId) => { await unpairDeviceService(userId, String(req.params.deviceId)); });

export const getDeviceMetrics = handle(200, "Metrics retrieved successfully",
  (req, userId) => getDeviceMetricsService(userId, String(req.params.deviceId)));

export const saveDeviceMetrics = handle(201, "Metrics synced successfully",
  async (req, userId) => { await saveDeviceMetricsService(userId, String(req.params.deviceId), req.body); });
