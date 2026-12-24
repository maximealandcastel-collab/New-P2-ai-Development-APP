jest.mock("../modules/user/user.model", () => ({
  UserModel: { findOne: jest.fn() },
}));
jest.mock("../modules/tenantAccess/tenantAccess.service", () => ({
  findLiveTenant: jest.fn(),
  listLiveTenants: jest.fn(),
  normalizeTenantRole: (value: unknown) => value,
}));
jest.mock("../utils/sendResponse", () =>
  jest.fn((res: any, payload: any) => {
    res.statusCode = payload.statusCode;
    res._payload = payload;
  }),
);
jest.mock("../modules/enterprise/enterprise-session.model", () => ({
  EnterpriseSessionModel: { findOne: jest.fn(), updateOne: jest.fn() },
}));

import jwt from "jsonwebtoken";
import { bootstrap, selectContext } from "../modules/enterprise/enterprise.controller";
import { EnterpriseSessionModel } from "../modules/enterprise/enterprise-session.model";
import { tenantConfiguration } from "../modules/enterprise/enterprise.service";
import { UserModel } from "../modules/user/user.model";
import { findLiveTenant } from "../modules/tenantAccess/tenantAccess.service";
import sendResponse from "../utils/sendResponse";

const secret = "enterprise-compatibility-test-secret";
const mockUserModel = UserModel as jest.Mocked<typeof UserModel>;
const mockSendResponse = sendResponse as jest.MockedFunction<typeof sendResponse>;
const mockFindLiveTenant = findLiveTenant as jest.MockedFunction<typeof findLiveTenant>;
const response = () => ({ statusCode: 200, _payload: null });
const request = (claims: Record<string, unknown> = {}) => ({
  headers: {
    authorization: `Bearer ${jwt.sign({ id: "u1", role: "user", ...claims }, secret)}`,
  },
});
const userQuery = (user: any) => ({
  select: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(user) }),
});

beforeEach(() => {
  process.env.SESSION_SECRET = secret;
  jest.clearAllMocks();
  // resetMocks in jest.config erases the factory implementation before each test.
  mockSendResponse.mockImplementation((res: any, payload: any) => {
    res.statusCode = payload.statusCode;
    res._payload = payload;
  });
  (EnterpriseSessionModel.findOne as jest.Mock).mockReturnValue({
    lean: jest.fn().mockResolvedValue(null),
  });
  mockFindLiveTenant.mockImplementation(async (id) =>
    id === "kmf-fitness"
      ? ({ tenantId: id, displayName: "KMF Fitness", isLive: true } as any)
      : null,
  );
});

describe("enterprise compatibility bootstrap", () => {
  test("rejects an unauthenticated request", async () => {
    const res = response();
    await bootstrap({ headers: {} } as any, res as any);
    expect(res.statusCode).toBe(401);
  });

  test("returns a successful null context for a user without membership", async () => {
    (mockUserModel.findOne as jest.Mock).mockReturnValueOnce(userQuery({
      _id: "u1", role: "user", gymAdminTenantIds: [],
    }));
    const res = response();
    await bootstrap(request() as any, res as any);
    expect(res.statusCode).toBe(200);
    expect((res as any)._payload.data.context).toBeNull();
    expect((res as any)._payload.data.memberships).toEqual({ items: [], nextCursor: null });
  });

  test("derives context and versioned branding from a live database membership", async () => {
    (mockUserModel.findOne as jest.Mock).mockReturnValueOnce(userQuery({
      _id: "u1", role: "user", tenantId: "kmf-fitness", tenantRole: "member",
      gymAdminTenantIds: [],
    }));
    const res = response();
    await bootstrap(request() as any, res as any);
    const context = (res as any)._payload.data.context;
    expect(context.roles).toEqual(["member"]);
    expect(context.tenant).toEqual(expect.objectContaining({
      schemaVersion: 1, id: "kmf-fitness", name: "KMF Fitness",
      timezone: "America/New_York",
    }));
  });

  test("does not grant a global admin tenant access without membership", async () => {
    (mockUserModel.findOne as jest.Mock).mockReturnValueOnce(userQuery({
      _id: "u1", role: "admin", gymAdminTenantIds: [],
    }));
    const res = response();
    await bootstrap(request({ role: "admin" }) as any, res as any);
    expect((res as any)._payload.data.context).toBeNull();
  });

  test("configuration always exposes the release schema", () => {
    expect(tenantConfiguration({ tenantId: "kmf-fitness", displayName: "KMF Fitness" })).toEqual(
      expect.objectContaining({
        schemaVersion: 1, id: "kmf-fitness", slogan: expect.any(String),
        logoUrl: expect.any(String), photos: expect.any(Array),
        locations: expect.any(Array), contact: expect.any(Object), tags: expect.any(Array),
      }),
    );
  });
  test("personal selection stays personal across bootstrap", async () => {
    (mockUserModel.findOne as jest.Mock).mockReturnValue(userQuery({
      _id: "u1", role: "user", tenantId: "kmf-fitness", tenantRole: "member",
      gymAdminTenantIds: [],
    }));
    (EnterpriseSessionModel.findOne as jest.Mock).mockReturnValue({
      lean: jest.fn().mockResolvedValue({tenantId:null,locationId:null}),
    });
    const res = response();
    await bootstrap(request() as any,res as any);
    expect((res as any)._payload.data.context).toBeNull();
  });
  test("foreign gym or location selections are denied before persistence", async () => {
    (mockUserModel.findOne as jest.Mock).mockReturnValue(userQuery({
      _id:"u1",role:"user",tenantId:"kmf-fitness",tenantRole:"member",
    }));
    for (const body of [{tenantId:"foreign"}, {tenantId:"kmf-fitness",locationId:"foreign-location"}]) {
      const res=response();
      await selectContext({...request(),body} as any,res as any);
      expect(res.statusCode).toBe(403);
    }
    expect(EnterpriseSessionModel.updateOne).not.toHaveBeenCalled();
  });
  test("a revoked selected gym does not silently fall back into another gym", async () => {
    (mockUserModel.findOne as jest.Mock).mockReturnValue(userQuery({
      _id:"u1",role:"user",tenantId:"kmf-fitness",tenantRole:"member",
    }));
    (EnterpriseSessionModel.findOne as jest.Mock).mockReturnValue({
      lean:jest.fn().mockResolvedValue({tenantId:"no-longer-authorized"}),
    });
    const res=response();
    await bootstrap(request() as any,res as any);
    expect((res as any)._payload.data.context).toBeNull();
  });
  test("approved configuration overrides bundled fallback and exposes locations", () => {
    const config=tenantConfiguration({tenantId:"kmf-fitness",displayName:"KMF Fitness",
      branding:{primaryColor:"#123456",logoUrl:"https://example.test/original.png"},
      locations:[{id:"location-a",name:"Approved location"}],
    });
    expect(config.primaryColor).toBe("#123456");
    expect(config.logoUrl).toBe("https://example.test/original.png");
    expect(config.locations[0].id).toBe("location-a");
    expect(tenantConfiguration({tenantId:"future-gym",displayName:"Future Gym"}).primaryColor).toBe("#27272A");
    expect(tenantConfiguration({tenantId:"kmf-fitness",displayName:"KMF Fitness"}).primaryColor).toBe("#22C55E");
  });
});