// The four kinds of RC truck on fuels.html: what each one carries, how to start it, and how they compare.
// Figures were checked on January 2, 2027. Each `source` is the page a figure came from.
(function (root) {
  const PARTS = {
    battery: { name: "Battery pack", does: "Holds all the energy, and runs the radio too.", shot: "power0" },
    motor: { name: "Brushless motor", does: "Turns electricity into motion. The rotor is its only moving part.", shot: "motor1" },
    esc: { name: "Speed control", does: "Gives the motor as much power as your trigger asks for. It brakes, too.", shot: "x_esc" },
    nengine: { name: "Glow engine", does: "A hot glow plug lights the fuel. An electric starter on the back spins it up.", shot: "x_nengine" },
    gengine: { name: "Gasoline engine", does: "A spark plug lights the fuel. You start it with a pull cord.", shot: "x_gengine" },
    clutch: { name: "Flywheel and clutch", does: "Lets the engine idle while the truck stands still, then grabs as it revs up.", shot: "x_clutch" },
    nfilter: { name: "Air filter", does: "Oiled foam that keeps grit out of the engine.", shot: "x_nfilter" },
    gfilter: { name: "Air filter", does: "Keeps dirt out of the engine. Clean it after every few runs.", shot: "x_gfilter" },
    ntank: { name: "Fuel tank", does: "Holds nitro fuel: methanol, nitromethane and oil.", shot: "x_ntank" },
    gtank: { name: "Fuel tank", does: "Holds pump gasoline mixed with 2-stroke oil.", shot: "x_gtank" },
    npipe: { name: "Tuned pipe", does: "Carries exhaust away. Its shape pushes unburned fuel back in for more power.", shot: "x_npipe" },
    gpipe: { name: "Muffler", does: "Carries exhaust away and takes the edge off the noise.", shot: "x_gpipe" },
    servo: { name: "Throttle servo", does: "A small motor that opens the throttle, or pulls the brake.", shot: "x_servo" },
    radio: { name: "Radio box", does: "Holds the receiver and its own small battery, since the engine doesn't power them.", shot: "x_radio" },
    h2tanks: { name: "Hydrogen cartridges", does: "Store hydrogen inside a metal powder, at low pressure.", shot: "x_h2tanks" },
    h2cell: { name: "Fuel cell", does: "Joins hydrogen with oxygen from the air. That makes electricity and water. Nothing burns.", shot: "x_h2cell" },
    h2pack: { name: "Helper battery", does: "Gives the punch for speeding up, which a small fuel cell can't.", shot: "x_h2pack" },
  };
  const FUELS = [
    { id: "battery", name: "Battery", color: 0, parts: ["motor", "esc", "battery"], start: ["Charge the pack.", "Plug it in and switch on.", "Drive."] },
    { id: "nitro", name: "Nitro", color: 1, parts: ["nengine", "clutch", "nfilter", "npipe", "servo", "ntank", "radio"], start: ["Fill the tank with nitro fuel.", "Heat the glow plug and spin the starter.", "Let it warm up. A new engine needs about five gentle tanks first."] },
    { id: "gas", name: "Gasoline", color: 2, parts: ["gengine", "clutch", "gfilter", "gpipe", "servo", "gtank", "radio"], start: ["Mix gasoline and 2-stroke oil as the engine's manual says.", "Fill the tank and pull the cord.", "Let it warm up, then drive."] },
    { id: "hydrogen", name: "Hydrogen", color: 3, parts: ["motor", "esc", "h2pack", "h2cell", "h2tanks"], start: ["Fill the cartridges with the kit maker's own charger.", "Click them in, out in the open air.", "Let the fuel cell start, then drive."] },
  ];
  // The same five jobs on every truck, and the parts that do them. Same order as FUELS.
  const JOBS = [
    { name: "Holds the energy", by: [["battery"], ["ntank"], ["gtank"], ["h2tanks"]] },
    { name: "Makes it move", by: [["motor"], ["nengine", "clutch"], ["gengine", "clutch"], ["h2cell", "motor"]] },
    { name: "Obeys the trigger", by: [["esc"], ["servo"], ["servo"], ["esc"]] },
    { name: "Breathes", by: [[], ["nfilter", "npipe"], ["gfilter", "gpipe"], ["h2cell"]] },
    { name: "Runs the radio", by: [["battery"], ["radio"], ["radio"], ["h2pack"]] },
  ];
  const TX = "https://traxxas.com/", RCV = "https://rcvisions.com/blogs/rc-visons-journal/gas-powered-rc-cars-guide", CX = "https://www.competitionx.com/?p=789", CELL = "https://www.fuelcellearth.com/fuel-cell-products/h-cell-2-0/", LOSI = "https://www.horizonhobby.com/product/1-5-5ive-t-2.0-v2-4x4-bnd-gas-short-course-truck/LOS05014V2.html", LSPEC = "https://www.losi.com/product/losi-1-5-5ive-t-2.0-4wd-short-course-truck-gas-bnd-grey-orange-white/LOS05014T2.html";
  const SLASH = TX + "slash-4x4-vxl-68386-4", JATO = TX + "jato-33-55077-3", JREV = "https://rccarsguide.com/blog/traxxas-jato-3-3-review";
  const ROWS = [
    { name: "Example", cells: [["Traxxas Slash 4x4 VXL, 1/10 scale", SLASH], ["Traxxas Jato 3.3, 1/10 scale", JATO], ["Losi 5IVE-T 2.0, 1/5 scale, now discontinued", LOSI], ["An electric 1/10 truck with Horizon Fuel Cell's H-Cell 2.0 kit", CELL]] },
    { name: "Price", cells: [["$429.95, plus battery and charger", SLASH], ["$499.95, plus fuel", JATO], ["$1,599.99 on its last listing", LOSI], ["$1,799 for the kit, plus the truck", CELL]] },
    { name: "Weight", cells: [["5.8 lb", SLASH], ["5.2 lb", JATO], ["35.4 lb", LSPEC], ["Depends on the truck"]] },
    { name: "Power unit", cells: [["3500 kV brushless motor", SLASH], ["3.3 cc engine, 75 cc tank", JATO], ["32 cc engine, 800 cc tank", LSPEC], ["30 W fuel cell with a battery", CELL]] },
    { name: "One fill lasts", cells: [["10 to 30 minutes", CX], ["10 to 15 minutes", CX], ["30 to 45 minutes", RCV], ["Up to 4 times the battery alone, says the maker", CELL]] },
    { name: "To go again", cells: [["Swap the pack, or charge it"], ["Refill the tank"], ["Refill the tank"], ["Swap the cartridges"]] },
    { name: "Upkeep", cells: [["Low. Keep it clean and look after the battery"], ["High. Clean the filter every hour, tune it, oil it after each day", JREV], ["Medium. Filter, spark plug, and don't store mixed fuel in it", RCV], ["Follow the kit's manual"]] },
    { name: "Comes out the back", cells: [["Nothing"], ["Exhaust, oil and noise"], ["Exhaust and noise"], ["Water"]] },
    { name: "Good for", cells: [["A first truck, and most people"], ["People who like tuning an engine"], ["Big trucks and a lot of space"], ["Experiments and classrooms"]] },
  ];
  // Full-size cars: the share of the energy that reaches the wheels, in percent.
  const EPA = "https://www.fueleconomy.gov/feg/", WHEELS = [
    { name: "Electric, highway", from: 71, to: 73, source: EPA + "atv-ev.shtml" }, { name: "Electric, city", from: 60, to: 66, source: EPA + "atv-ev.shtml" },
    { name: "Gasoline, highway", from: 22, to: 30, source: EPA + "atv.shtml" }, { name: "Gasoline, city", from: 14, to: 20, source: EPA + "atv.shtml" },
  ];
  const api = { PARTS, FUELS, JOBS, ROWS, WHEELS };
  if (typeof module !== "undefined") module.exports = api; else root.Fuels = api;
})(this);
