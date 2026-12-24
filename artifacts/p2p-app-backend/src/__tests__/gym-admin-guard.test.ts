jest.mock("../modules/user/user.model", () => ({
  UserModel: { findOne: jest.fn() },
}));
jest.mock("../modules/tenantAccess/tenantAccess.service", () => ({
  findLiveTenant: jest.fn(),
}));
jest.mock("../utils/sendResponse", () =>
  jest.fn((res: any, payload: any) => {
    res.statusCode = payload.statusCode;
    res._payload = payload;
  }),
);

import jwt from "jsonwebtoken";
import { requireGymAdminTenant } from "../middlewares/gymAdminGuard";
import { UserModel } from "../modules/user/user.model";
import sendResponse from "../utils/sendResponse";
import { guardRole } from "../middlewares/roleGuard";
import { findLiveTenant } from "../modules/tenantAccess/tenantAccess.service";

const secret = "tenant-guard-test-secret";
const mockUserModel = UserModel as jest.Mocked<typeof UserModel>;
const mockSendResponse = sendResponse as jest.MockedFunction<typeof sendResponse>;
const mockFindLiveTenant = findLiveTenant as jest.MockedFunction<
  typeof findLiveTenant
>;
const token = (role = "user") => jwt.sign({ id: "u1", role, email: "admin@kmf.test" }, secret, { expiresIn: "1h" });
const req = (tenantId: string, role = "user") => ({ params: { tenantId }, headers: { authorization: `Bearer ${token(role)}` } });
const res = () => ({ statusCode: 200, _payload: null });

beforeEach(() => {
  process.env.SESSION_SECRET = secret;
  jest.clearAllMocks();
  // resetMocks in jest.config erases the factory implementation before each test.
  mockSendResponse.mockImplementation((res: any, payload: any) => {
    res.statusCode = payload.statusCode;
    res._payload = payload;
  });
  mockFindLiveTenant.mockImplementation(async (tenantId) =>
    tenantId === "other-gym"
      ? null
      : ({ tenantId, displayName: tenantId, isLive: true } as any),
  );
});

describe("tenant gym administration", () => {
  test("KMF gym admin cannot request another tenant", async () => {
    const response = res();
    await requireGymAdminTenant(req("other-gym") as any, response as any, jest.fn());
    expect(mockUserModel.findOne).not.toHaveBeenCalled();
    expect(mockSendResponse).toHaveBeenCalledWith(response, expect.objectContaining({ statusCode: 400 }));
  });

  test("ordinary user cannot call KMF endpoints", async () => {
    (mockUserModel.findOne as jest.Mock).mockReturnValueOnce({ select: jest.fn().mockResolvedValue(null) });
    const response = res();
    const next = jest.fn();
    await requireGymAdminTenant(req("kmf-fitness") as any, response as any, next);
    expect(next).not.toHaveBeenCalled();
    expect(mockUserModel.findOne).toHaveBeenCalledWith(expect.objectContaining({ gymAdminTenantIds: "kmf-fitness" }));
    expect(mockSendResponse).toHaveBeenCalledWith(response, expect.objectContaining({ statusCode: 403 }));
  });

  test("KMF gym admin cannot call global admin APIs", async () => {
    const response = res();
    const next = jest.fn();
    await guardRole(["admin"])(req("kmf-fitness") as any, response as any, next);
    expect(next).not.toHaveBeenCalled();
    expect(mockSendResponse).toHaveBeenCalledWith(response, expect.objectContaining({ statusCode: 403 }));
  });

  test("a database-created live gym accepts its assigned administrator", async () => {
    (mockUserModel.findOne as jest.Mock).mockReturnValueOnce({
      select: jest.fn().mockResolvedValue({ _id: "u1" }),
    });
    const response = res();
    const next = jest.fn();
    await requireGymAdminTenant(
      req("new-live-gym") as any,
      response as any,
      next,
    );
    expect(mockFindLiveTenant).toHaveBeenCalledWith("new-live-gym");
    expect(mockUserModel.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ gymAdminTenantIds: "new-live-gym" }),
    );
    expect(next).toHaveBeenCalledTimes(1);
  });
});