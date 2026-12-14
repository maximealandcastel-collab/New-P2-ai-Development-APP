jest.mock("../modules/trainer/trainer.model", () => ({
  TrainerModel: { findById: jest.fn() },
}));
jest.mock("../modules/exerciseBlock/exerciseBlock.model", () => ({
  ExerciseBlockModel: { findById: jest.fn() },
}));

import { TrainerModel } from "../modules/trainer/trainer.model";
import { ExerciseBlockModel } from "../modules/exerciseBlock/exerciseBlock.model";
import {
  assertExerciseBlockMutationAuthorized,
  assertTrainerMutationAuthorized,
} from "../modules/trainer/trainer.authorization";

const mockFindById = TrainerModel.findById as jest.Mock;
const mockFindBlockById = ExerciseBlockModel.findById as jest.Mock;

describe("trainer mutation ownership", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockTrainer = (userId: string) => {
    mockFindById.mockReturnValue({
      select: () => ({ lean: async () => ({ userId }) }),
    });
  };

  const mockBlock = (trainerId: string) => {
    mockFindBlockById.mockReturnValue({
      select: () => ({ lean: async () => ({ trainerId }) }),
    });
  };

  test("rejects a trainer attempting to mutate another trainer", async () => {
    mockFindById.mockReturnValue({
      select: () => ({ lean: async () => ({ userId: "owner-a" }) }),
    });

    await expect(
      assertTrainerMutationAuthorized("trainer-b", {
        id: "owner-b",
        role: "trainer",
      }),
    ).rejects.toThrow("only manage your own trainer profile");
  });

  test("allows the owning trainer", async () => {
    mockFindById.mockReturnValue({
      select: () => ({ lean: async () => ({ userId: "owner-a" }) }),
    });

    await expect(
      assertTrainerMutationAuthorized("trainer-a", {
        id: "owner-a",
        role: "trainer",
      }),
    ).resolves.toBeUndefined();
  });

  test("allows an explicit global admin", async () => {
    await expect(
      assertTrainerMutationAuthorized("any-trainer", {
        id: "global-admin",
        role: "admin",
      }),
    ).resolves.toBeUndefined();
    expect(mockFindById).not.toHaveBeenCalled();
  });

  test("rejects a cross-trainer exercise block mutation", async () => {
    mockTrainer("owner-a");
    mockBlock("trainer-a");

    await expect(
      assertExerciseBlockMutationAuthorized("trainer-b", "block-a", {
        id: "owner-a",
        role: "trainer",
      }),
    ).rejects.toThrow("only manage your own trainer profile");
  });

  test("rejects a block that does not belong to the route trainer", async () => {
    mockTrainer("owner-a");
    mockBlock("trainer-other");

    await expect(
      assertExerciseBlockMutationAuthorized("trainer-a", "block-a", {
        id: "owner-a",
        role: "trainer",
      }),
    ).rejects.toThrow("does not belong to this trainer");
  });

  test("allows the owner to mutate a nested block", async () => {
    mockTrainer("owner-a");
    mockBlock("trainer-a");

    await expect(
      assertExerciseBlockMutationAuthorized("trainer-a", "block-a", {
        id: "owner-a",
        role: "trainer",
      }),
    ).resolves.toBeUndefined();
  });

  test("allows a global admin to mutate a nested block", async () => {
    mockBlock("trainer-a");

    await expect(
      assertExerciseBlockMutationAuthorized("trainer-a", "block-a", {
        id: "global-admin",
        role: "admin",
      }),
    ).resolves.toBeUndefined();
    expect(mockFindById).not.toHaveBeenCalled();
  });
});
