# Frost Guard — Tomato & Onion Cold-Protection Advice Review

Reviewed on 2026-12-17 without modifying `engine/risk.py`.

## Summary of Findings

For **grape**, `engine/risk.py` already cites ICAR–NRC Grapes. For **tomato** and **onion**, we checked ICAR and Indian agricultural university sources below. While institutional pages confirm temperature sensitivity/hardiness and a general ICAR winter-frost article exists, **no standalone, crop-specific ICAR or Indian agricultural university field cold-protection protocol was found** directly on the verified pages for tomato or onion. Consequently, keeping tomato and onion advice in `engine/risk.py` marked as **provisional** (and advising farmers to confirm with their local agriculture officer / KVK) remains appropriate.

## Sources Checked

### 1. General Winter Crop Frost Management (ICAR)
- **Source:** ICAR *Indian Farming*, Vol. 63, No. 8 (2013) — *"Frost Management during crop production in winter season"* (Rani Saxena, Prasoon Mathur, Shiv Prasad)
- **Link:** https://epubs.icar.org.in/index.php/IndFarm/article/view/54588
- **Verified content:** Notes that frost occurs when air dew point falls below freezing and damages high-value fruits and vegetables; recommends adopting direct/indirect protection methods and consulting agricultural scientists/specialists. (The abstract page does not enumerate tomato- or onion-specific steps.)

### 2. Tomato
- **Source:** Tamil Nadu Agricultural University (TNAU) Agritech Portal — *Organic Farming: Tomato Climate and Varieties*
- **Link:** https://agritech.tnau.ac.in/org_farm/orgfarm_tomato_climate.html
- **Verified content:** States tomato is a warm-season crop (`15–27 °C`) that **"cannot stand severe frost."** No specific frost-mitigation steps are listed on this page.
- **Source:** ICAR–Indian Institute of Vegetable Research (IIVR) — *Tomato*
- **Link:** https://icariivr.org.in/tomato/
- **Verified content:** General crop overview; no dedicated cold-wave/frost protection advisory found on the main tomato page.
- **Gap:** No direct ICAR or state agricultural university webpage/bulletin exclusively detailing field tomato cold-protection steps was found in this search. (Current `engine/risk.py` advice—light evening irrigation when irrigated, covering young/sensitive plants before dusk and removing covers after sunrise, plus local agriculture officer confirmation—should remain labeled provisional.)

### 3. Onion
- **Source:** ICAR–Directorate of Onion and Garlic Research (ICAR–DOGR) — *Onion Agropedia*
- **Link:** https://www.dogr.res.in/index.php/component/content/article/onion-agropedia-2?layout=edit&catid=2
- **Verified content:** States **"onion plant is hardy and in the young stage can withstand freezing temperature also,"** and notes for cold storage that temperatures **below `-2 °C`** may cause freezing injury. No dedicated field frost-mitigation checklist is listed on that page.
- **Source:** Vikaspedia (Agriculture) — *Onion (Allium cepa)*
- **Link:** https://agriculture.vikaspedia.in/viewcontent/agriculture/crop-production/package-of-practices/vegetables-1/onion-allium-cepa?lgn=en
- **Verified content:** General onion package of practices; no standalone field frost-protection advisory found.
- **Gap:** No verified ICAR or agricultural university field cold-protection advisory specific to onion frost events was found. (Current `engine/risk.py` advice—light evening irrigation when irrigated, inspecting the crop early in the morning, and confirming with a local agriculture officer—should remain labeled provisional.)

## Recommendation
- Do **not** change `engine/risk.py` bands or advice yet; keep non-grape advice explicitly labeled **provisional** and verify district-specific recommendations with the local Krishi Vigyan Kendra (KVK) or state agricultural university (e.g., MPKV Rahuri for Maharashtra).
