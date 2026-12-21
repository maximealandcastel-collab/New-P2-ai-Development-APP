import {boundsSchema, nearby, published} from "../marketplace.geo";

const gym = {
  enabled: true, venuePublished: true, venueName: "Gym", venueAddress: "Public address",
  latitude: 40.93, longitude: -73.89, serviceRadiusKm: 5, homeVisitsApproved: true,
  areaLatitude: 40.93, areaLongitude: -73.89,
  services: [{mode: "gym"}, {mode: "home"}, {mode: "virtual"}],
};

test("map requires explicit publication and a physical service", () => {
  expect(published(gym)).toBe(true);
  for (const change of [{enabled:false}, {venuePublished:false}, {venuePublished:undefined},
    {services:[{mode:"home"}]}, {latitude:91}, {longitude:null}, {venueName:""}])
    expect(published({...gym,...change})).toBe(false);
});

test("incomplete venue records are skipped without breaking valid map pins", () => {
  const invalid = [{venueName:null}, {venueAddress:undefined}, {venueAddress:42},
    {services:null}, {services:[null,{mode:"gym"}]}];
  const records = invalid.map(fields => ({...gym,...fields} as unknown as typeof gym));
  expect([...records, gym].filter(published)).toEqual([gym]);
});

test("home area never becomes a pin or precise distance", () => {
  const home = {...gym, services:[{mode:"home"}]};
  expect(published(home)).toBe(false);
  expect(nearby(home,40.93,-73.89,25)).toEqual({});
  expect(nearby(home,41,-73.89,25)).toBeNull();
  expect(nearby(home,40.96,-73.89,1)).toBeNull();
  expect(nearby({...home,homeVisitsApproved:false},40.93,-73.89,25)).toBeNull();
});

test("virtual does not defeat a selected mode or inherit a gym distance", () => {
  expect(nearby(gym,40.93,-73.89,2,"gym")).toEqual({distanceKm:0});
  expect(nearby(gym,40.93,-73.89,2,"virtual")).toEqual({});
  expect(nearby(gym,0,0,2,"gym")).toBeNull();
  expect(nearby(gym,0,0,2,"home")).toBeNull();
  expect(nearby(gym,0,0,2)).toEqual({});
});

test("viewport validates coordinates and supports dateline crossing", () => {
  const box = {west:"170",east:"-170",south:"-10",north:"10"};
  expect(boundsSchema.safeParse(box).success).toBe(true);
  for (const change of [{west:"181"},{north:"-11"},{south:"bad"},{east:undefined}])
    expect(boundsSchema.safeParse({...box,...change}).success).toBe(false);
});
