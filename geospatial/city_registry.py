"""
City & Urban Zone Registry for ThermaSense AI.

Defines authentic geographic coordinates, land-use profiles, climatic baselines,
and demographic/environmental reference parameters for 7 Indian cities, with
Indore as the primary validated city and an extensible schema for global expansion.

IMPORTANT PROVENANCE NOTE:
When Google Earth Engine (GEE) credentials are not configured, these parameters
drive a deterministic, city-calibrated synthetic benchmark dataset explicitly
labeled as `synthetic_demo`. They must NEVER be presented as live satellite
observations.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List


@dataclass(frozen=True)
class ZoneProfile:
    zone_id: str
    name: str
    lat: float
    lon: float
    area_km2: float
    land_use: str
    base_summer_lst_c: float       # Typical May daytime surface temperature (°C)
    base_ndvi: float               # Normalized Difference Vegetation Index (-1..1)
    base_ndbi: float               # Normalized Difference Built-up Index (-1..1)
    population_density: int        # People per km²
    impervious_pct: float          # Impervious surface fraction (%)
    roof_area_pct: float           # Fraction of zone area occupied by rooftops (%)
    road_area_pct: float           # Fraction of zone area occupied by paved roads (%)
    open_land_pct: float           # Available plantable/open urban land (%)
    socioeconomic_vuln: float      # Proxy index 0..1 (informal housing / heat exposure)
    elevation_m: float


@dataclass(frozen=True)
class CityConfig:
    city_id: str
    name: str
    state: str
    country: str
    center_lat: float
    center_lon: float
    default_zoom: int
    climate_zone: str
    rural_baseline_lst_c: float    # Rural reference LST in peak summer (°C)
    annual_air_temp_mean_c: float  # Mean 2m air temperature (°C)
    peak_summer_air_c: float       # Peak daytime 2m air temperature (°C)
    monsoon_cooling_c: float       # Typical seasonal drop during monsoon
    winter_cooling_c: float        # Typical seasonal drop in winter
    warming_trend_c_per_yr: float  # Historical multi-year urban warming rate
    population_total: int
    is_primary_validated: bool
    zones: List[ZoneProfile]


def _make_zone(
    prefix: str,
    idx: int,
    name: str,
    lat: float,
    lon: float,
    area_km2: float,
    land_use: str,
    lst: float,
    ndvi: float,
    ndbi: float,
    pop_dens: int,
    imp: float,
    roof: float,
    road: float,
    open_land: float,
    se_vuln: float,
    elev: float,
) -> ZoneProfile:
    return ZoneProfile(
        zone_id=f"{prefix}_z{idx:02d}",
        name=name,
        lat=lat,
        lon=lon,
        area_km2=area_km2,
        land_use=land_use,
        base_summer_lst_c=lst,
        base_ndvi=ndvi,
        base_ndbi=ndbi,
        population_density=pop_dens,
        impervious_pct=imp,
        roof_area_pct=roof,
        road_area_pct=road,
        open_land_pct=open_land,
        socioeconomic_vuln=se_vuln,
        elevation_m=elev,
    )


CITY_REGISTRY: Dict[str, CityConfig] = {
    "indore": CityConfig(
        city_id="indore",
        name="Indore",
        state="Madhya Pradesh",
        country="India",
        center_lat=22.7196,
        center_lon=75.8577,
        default_zoom=12,
        climate_zone="Humid Subtropical / Semi-Arid Malwa Plateau",
        rural_baseline_lst_c=37.4,
        annual_air_temp_mean_c=25.4,
        peak_summer_air_c=40.8,
        monsoon_cooling_c=9.8,
        winter_cooling_c=13.5,
        warming_trend_c_per_yr=0.21,
        population_total=3300000,
        is_primary_validated=True,
        zones=[
            _make_zone("ind", 1, "Sanwer Road Industrial Estate", 22.7685, 75.8452, 3.8, "Industrial", 47.8, 0.08, 0.39, 11400, 88, 42, 24, 10, 0.78, 545),
            _make_zone("ind", 2, "Dewas Naka Logistics Hub", 22.7790, 75.8940, 4.1, "Industrial", 47.2, 0.09, 0.37, 9800, 85, 38, 28, 12, 0.72, 548),
            _make_zone("ind", 3, "Rajwada & Sarafa Core", 22.7186, 75.8553, 2.1, "Dense Commercial", 46.1, 0.07, 0.41, 34200, 93, 52, 23, 4, 0.76, 553),
            _make_zone("ind", 4, "Malharganj Old City", 22.7235, 75.8430, 2.3, "High-Density Residential", 45.6, 0.09, 0.36, 31800, 89, 50, 21, 5, 0.81, 551),
            _make_zone("ind", 5, "Khajrana High-Density", 22.7310, 75.9085, 3.2, "High-Density Residential", 45.4, 0.11, 0.34, 29400, 84, 46, 19, 8, 0.86, 556),
            _make_zone("ind", 6, "Azad Nagar & Musakhedi", 22.7055, 75.8945, 3.4, "High-Density Residential", 45.2, 0.12, 0.33, 27900, 82, 44, 19, 9, 0.88, 558),
            _make_zone("ind", 7, "Chandan Nagar", 22.7118, 75.8215, 2.9, "High-Density Residential", 45.1, 0.11, 0.34, 28600, 83, 45, 18, 9, 0.89, 549),
            _make_zone("ind", 8, "Banganga & Pardesipura", 22.7480, 75.8565, 3.1, "Industrial", 46.3, 0.10, 0.36, 22400, 86, 44, 22, 8, 0.83, 547),
            _make_zone("ind", 9, "Bhawarkua Transit & Coaching", 22.6915, 75.8675, 2.6, "Transit Corridor", 44.8, 0.13, 0.32, 26100, 84, 41, 27, 9, 0.68, 560),
            _make_zone("ind", 10, "Vijay Nagar Commercial", 22.7533, 75.8937, 3.3, "Dense Commercial", 44.5, 0.16, 0.31, 19800, 81, 39, 26, 12, 0.44, 552),
            _make_zone("ind", 11, "MR-10 Arterial Corridor", 22.7620, 75.8750, 3.5, "Transit Corridor", 44.9, 0.14, 0.30, 15200, 79, 32, 31, 15, 0.56, 550),
            _make_zone("ind", 12, "Palasia & MG Road", 22.7244, 75.8839, 2.5, "Dense Commercial", 43.9, 0.19, 0.28, 22100, 78, 40, 24, 11, 0.41, 554),
            _make_zone("ind", 13, "Lasudia Mori Mixed Zone", 22.7715, 75.9080, 3.7, "Industrial", 46.0, 0.12, 0.34, 14600, 80, 37, 23, 15, 0.74, 551),
            _make_zone("ind", 14, "Super Corridor West", 22.7555, 75.8050, 4.4, "Peri-Urban", 44.2, 0.17, 0.26, 7400, 64, 24, 22, 32, 0.52, 542),
            _make_zone("ind", 15, "Sudama Nagar", 22.6940, 75.8345, 2.8, "Mixed Residential", 43.4, 0.21, 0.24, 21300, 74, 40, 18, 14, 0.54, 555),
            _make_zone("ind", 16, "Annapurna Road Sector", 22.6880, 75.8440, 2.9, "Mixed Residential", 43.1, 0.22, 0.23, 19700, 72, 38, 19, 16, 0.49, 557),
            _make_zone("ind", 17, "Rajendra Nagar", 22.6710, 75.8390, 3.3, "Mixed Residential", 42.6, 0.24, 0.21, 16400, 68, 35, 19, 20, 0.48, 561),
            _make_zone("ind", 18, "Geeta Bhawan & South Tukoganj", 22.7175, 75.8820, 2.4, "Institutional", 42.2, 0.27, 0.20, 17500, 69, 34, 20, 18, 0.38, 555),
            _make_zone("ind", 19, "Nipania Growth Sector", 22.7610, 75.9185, 3.6, "Peri-Urban", 42.8, 0.23, 0.22, 13200, 65, 31, 19, 26, 0.45, 554),
            _make_zone("ind", 20, "Pipliyahana Sector", 22.7085, 75.9140, 3.2, "Mixed Residential", 42.5, 0.25, 0.20, 16800, 67, 34, 18, 22, 0.53, 560),
            _make_zone("ind", 21, "Rau Bypass & Industrial Fringe", 22.6365, 75.8095, 4.2, "Peri-Urban", 43.7, 0.21, 0.25, 11800, 66, 29, 21, 28, 0.65, 564),
            _make_zone("ind", 22, "Bicholi Mardana", 22.6995, 75.9280, 3.5, "Mixed Residential", 41.2, 0.32, 0.14, 11200, 56, 28, 15, 31, 0.36, 566),
            _make_zone("ind", 23, "DAVV & Khandwa Road Campus", 22.6815, 75.8795, 3.1, "Institutional", 40.4, 0.38, 0.11, 9400, 48, 22, 14, 38, 0.34, 564),
            _make_zone("ind", 24, "Pipliyapala Regional Park Buffer", 22.6805, 75.8565, 3.0, "Urban Green/Water", 37.9, 0.54, -0.12, 4200, 26, 11, 9, 58, 0.28, 562),
        ],
    ),
    "bhopal": CityConfig(
        city_id="bhopal",
        name="Bhopal",
        state="Madhya Pradesh",
        country="India",
        center_lat=23.2599,
        center_lon=77.4126,
        default_zoom=12,
        climate_zone="Humid Subtropical (Lake City)",
        rural_baseline_lst_c=37.1,
        annual_air_temp_mean_c=25.1,
        peak_summer_air_c=41.2,
        monsoon_cooling_c=10.2,
        winter_cooling_c=14.1,
        warming_trend_c_per_yr=0.19,
        population_total=2550000,
        is_primary_validated=False,
        zones=[
            _make_zone("bpl", 1, "Govindpura Industrial Area", 23.2565, 77.4580, 4.0, "Industrial", 47.4, 0.09, 0.38, 13400, 86, 41, 24, 11, 0.77, 505),
            _make_zone("bpl", 2, "Old Bhopal & Chowk Bazaar", 23.2640, 77.4015, 2.3, "Dense Commercial", 46.2, 0.08, 0.40, 35600, 92, 51, 22, 4, 0.84, 512),
            _make_zone("bpl", 3, "Jahangirabad & Barkhedi", 23.2515, 77.4190, 2.4, "High-Density Residential", 45.5, 0.11, 0.35, 31200, 86, 48, 20, 7, 0.86, 508),
            _make_zone("bpl", 4, "MP Nagar Commercial Hub", 23.2332, 77.4343, 2.7, "Dense Commercial", 45.1, 0.13, 0.34, 22800, 85, 42, 26, 9, 0.48, 506),
            _make_zone("bpl", 5, "Karond & Mandi Sector", 23.2980, 77.4090, 3.6, "Transit Corridor", 45.7, 0.12, 0.33, 24100, 81, 40, 24, 13, 0.82, 502),
            _make_zone("bpl", 6, "Bairagarh (Sant Hirdaram)", 23.2745, 77.3390, 3.4, "High-Density Residential", 44.6, 0.14, 0.31, 25400, 79, 43, 20, 12, 0.74, 514),
            _make_zone("bpl", 7, "Kolar Road Corridor", 23.1820, 77.4195, 3.9, "Mixed Residential", 43.9, 0.18, 0.27, 21900, 75, 39, 20, 16, 0.62, 510),
            _make_zone("bpl", 8, "Ayodhya Bypass Sector", 23.2740, 77.4760, 3.8, "Peri-Urban", 44.4, 0.17, 0.28, 15200, 71, 33, 22, 22, 0.66, 503),
            _make_zone("bpl", 9, "Habibganj & Rani Kamlapati", 23.2295, 77.4395, 2.6, "Transit Corridor", 43.5, 0.20, 0.25, 18400, 74, 34, 26, 15, 0.45, 509),
            _make_zone("bpl", 10, "TT Nagar & New Market", 23.2360, 77.4005, 2.5, "Dense Commercial", 43.2, 0.22, 0.24, 21000, 75, 38, 22, 14, 0.51, 520),
            _make_zone("bpl", 11, "BHEL Township Barkheda", 23.2275, 77.4690, 3.7, "Institutional", 41.3, 0.36, 0.14, 11800, 52, 26, 15, 34, 0.42, 504),
            _make_zone("bpl", 12, "Arera Colony", 23.2140, 77.4345, 3.1, "Mixed Residential", 40.8, 0.39, 0.12, 13400, 50, 29, 15, 32, 0.29, 515),
            _make_zone("bpl", 13, "Shahpura & Gulmohar", 23.1995, 77.4365, 3.0, "Mixed Residential", 41.5, 0.33, 0.16, 15100, 58, 32, 16, 26, 0.35, 511),
            _make_zone("bpl", 14, "Kohefiza & VIP Road", 23.2680, 77.3810, 2.9, "Mixed Residential", 40.9, 0.34, 0.15, 14900, 56, 30, 16, 25, 0.41, 525),
            _make_zone("bpl", 15, "Saket Nagar & AIIMS Zone", 23.2085, 77.4565, 3.2, "Institutional", 41.8, 0.30, 0.18, 14200, 60, 30, 18, 25, 0.39, 507),
            _make_zone("bpl", 16, "Upper Lake & Van Vihar Buffer", 23.2345, 77.3675, 4.2, "Urban Green/Water", 36.8, 0.58, -0.18, 3100, 18, 8, 7, 65, 0.24, 523),
        ],
    ),
    "delhi": CityConfig(
        city_id="delhi",
        name="Delhi",
        state="NCT of Delhi",
        country="India",
        center_lat=28.6139,
        center_lon=77.2090,
        default_zoom=11,
        climate_zone="Semi-Arid Continental (Indo-Gangetic Plain)",
        rural_baseline_lst_c=39.6,
        annual_air_temp_mean_c=25.8,
        peak_summer_air_c=44.2,
        monsoon_cooling_c=8.9,
        winter_cooling_c=17.4,
        warming_trend_c_per_yr=0.26,
        population_total=19800000,
        is_primary_validated=False,
        zones=[
            _make_zone("del", 1, "Bawana Industrial Sector", 28.7970, 77.0480, 4.8, "Industrial", 50.2, 0.06, 0.42, 16800, 89, 43, 25, 9, 0.85, 215),
            _make_zone("del", 2, "Okhla Industrial Phase II", 28.5355, 77.2740, 3.9, "Industrial", 49.4, 0.08, 0.40, 21400, 88, 44, 24, 8, 0.81, 212),
            _make_zone("del", 3, "Seelampur & Northeast Dense", 28.6705, 77.2690, 3.0, "High-Density Residential", 48.9, 0.07, 0.41, 46200, 94, 54, 21, 3, 0.93, 211),
            _make_zone("del", 4, "Chandni Chowk & Sadar Bazaar", 28.6562, 77.2300, 2.5, "Dense Commercial", 48.6, 0.06, 0.43, 44500, 95, 55, 22, 3, 0.84, 216),
            _make_zone("del", 5, "Karol Bagh Commercial", 28.6519, 77.1909, 2.8, "Dense Commercial", 47.8, 0.09, 0.39, 36800, 91, 50, 24, 5, 0.68, 220),
            _make_zone("del", 6, "Shahdara Urban Core", 28.6730, 77.2895, 3.3, "High-Density Residential", 48.2, 0.09, 0.38, 41200, 90, 51, 20, 5, 0.88, 210),
            _make_zone("del", 7, "Najafgarh & Uttam Nagar", 28.6180, 77.0580, 4.1, "High-Density Residential", 48.4, 0.10, 0.37, 35400, 87, 48, 20, 7, 0.86, 214),
            _make_zone("del", 8, "Narela Industrial & Logistics", 28.8520, 77.0930, 4.6, "Industrial", 49.6, 0.09, 0.38, 14900, 83, 39, 24, 14, 0.82, 217),
            _make_zone("del", 9, "Rohini Sector 10–18", 28.7325, 77.1190, 3.8, "Mixed Residential", 46.9, 0.15, 0.32, 29600, 81, 42, 21, 12, 0.61, 218),
            _make_zone("del", 10, "Janakpuri & Vikaspuri", 28.6219, 77.0878, 3.4, "Mixed Residential", 46.4, 0.17, 0.30, 28900, 79, 41, 21, 13, 0.56, 217),
            _make_zone("del", 11, "Lajpat Nagar & Ring Road", 28.5677, 77.2433, 2.9, "Transit Corridor", 46.8, 0.14, 0.33, 31400, 84, 43, 25, 9, 0.55, 215),
            _make_zone("del", 12, "Dwarka Sub-City", 28.5921, 77.0460, 4.5, "Mixed Residential", 46.1, 0.19, 0.28, 22400, 74, 35, 22, 18, 0.46, 216),
            _make_zone("del", 13, "Connaught Place CBD", 28.6315, 77.2167, 2.6, "Dense Commercial", 45.7, 0.21, 0.27, 19200, 78, 38, 26, 12, 0.36, 221),
            _make_zone("del", 14, "Mayur Vihar East", 28.6040, 77.2950, 3.2, "Mixed Residential", 46.2, 0.18, 0.29, 27500, 77, 40, 20, 14, 0.59, 208),
            _make_zone("del", 15, "Pitampura & Netaji Subhash", 28.6980, 77.1410, 3.1, "Transit Corridor", 46.6, 0.16, 0.31, 28100, 81, 41, 23, 11, 0.54, 219),
            _make_zone("del", 16, "Saket & Mehrauli Edge", 28.5245, 77.2066, 3.4, "Mixed Residential", 44.8, 0.25, 0.22, 21300, 69, 35, 19, 20, 0.43, 236),
            _make_zone("del", 17, "Vasant Kunj Institutional", 28.5290, 77.1540, 3.8, "Institutional", 43.9, 0.31, 0.17, 14800, 58, 28, 17, 29, 0.34, 245),
            _make_zone("del", 18, "Central Ridge & Lodhi Greens", 28.5930, 77.2195, 3.6, "Urban Green/Water", 40.4, 0.55, -0.14, 5200, 24, 10, 9, 60, 0.22, 232),
        ],
    ),
    "mumbai": CityConfig(
        city_id="mumbai",
        name="Mumbai",
        state="Maharashtra",
        country="India",
        center_lat=19.0760,
        center_lon=72.8777,
        default_zoom=11,
        climate_zone="Tropical Wet and Dry (Coastal)",
        rural_baseline_lst_c=33.2,
        annual_air_temp_mean_c=27.5,
        peak_summer_air_c=35.8,
        monsoon_cooling_c=6.4,
        winter_cooling_c=5.2,
        warming_trend_c_per_yr=0.18,
        population_total=21200000,
        is_primary_validated=False,
        zones=[
            _make_zone("mum", 1, "Dharavi High-Density Cluster", 19.0422, 72.8553, 2.4, "High-Density Residential", 43.8, 0.05, 0.44, 62000, 96, 62, 18, 2, 0.96, 8),
            _make_zone("mum", 2, "Govandi & Mankhurd East", 19.0550, 72.9260, 3.2, "High-Density Residential", 43.4, 0.08, 0.40, 48500, 91, 55, 19, 5, 0.94, 9),
            _make_zone("mum", 3, "Kurla & Saki Naka", 19.0726, 72.8845, 3.1, "Transit Corridor", 43.1, 0.07, 0.41, 44200, 92, 52, 24, 4, 0.87, 11),
            _make_zone("mum", 4, "Andheri East MIDC", 19.1197, 72.8697, 3.6, "Industrial", 43.6, 0.09, 0.40, 31400, 90, 47, 25, 6, 0.72, 16),
            _make_zone("mum", 5, "Chembur Industrial & Refinery Edge", 19.0522, 72.9005, 3.5, "Industrial", 42.9, 0.12, 0.35, 30200, 84, 42, 23, 10, 0.75, 14),
            _make_zone("mum", 6, "Lower Parel & Worli Commercial", 18.9977, 72.8300, 2.7, "Dense Commercial", 42.3, 0.10, 0.38, 33800, 90, 49, 25, 5, 0.56, 10),
            _make_zone("mum", 7, "Bandra-Kurla Complex (BKC)", 19.0653, 72.8680, 2.9, "Dense Commercial", 42.1, 0.14, 0.34, 21400, 85, 41, 28, 9, 0.38, 9),
            _make_zone("mum", 8, "Dadar & Matunga Core", 19.0178, 72.8478, 2.6, "Dense Commercial", 41.8, 0.13, 0.35, 39600, 89, 50, 23, 5, 0.62, 11),
            _make_zone("mum", 9, "Bhandup Industrial Corridor", 19.1511, 72.9372, 3.4, "Industrial", 42.6, 0.14, 0.33, 29800, 82, 43, 21, 11, 0.78, 18),
            _make_zone("mum", 10, "Malad West & Link Road", 19.1874, 72.8390, 3.5, "Mixed Residential", 41.5, 0.16, 0.31, 35400, 82, 45, 21, 10, 0.67, 12),
            _make_zone("mum", 11, "Goregaon Film City Edge", 19.1663, 72.8526, 3.6, "Mixed Residential", 40.9, 0.22, 0.25, 28100, 74, 39, 19, 16, 0.54, 22),
            _make_zone("mum", 12, "Mulund West", 19.1726, 72.9425, 3.2, "Mixed Residential", 40.6, 0.24, 0.23, 27400, 72, 38, 18, 17, 0.49, 24),
            _make_zone("mum", 13, "Borivali West", 19.2307, 72.8567, 3.4, "Mixed Residential", 40.2, 0.25, 0.22, 29200, 73, 39, 18, 16, 0.51, 15),
            _make_zone("mum", 14, "Powai Lake & IIT Campus", 19.1260, 72.9090, 3.8, "Institutional", 38.4, 0.41, 0.08, 16400, 48, 24, 14, 34, 0.31, 36),
            _make_zone("mum", 15, "Colaba Coastal Heritage", 18.9067, 72.8147, 2.5, "Institutional", 38.8, 0.26, 0.19, 18900, 68, 36, 19, 16, 0.34, 9),
            _make_zone("mum", 16, "Sanjay Gandhi NP Buffer", 19.2147, 72.9106, 4.5, "Urban Green/Water", 34.4, 0.64, -0.22, 2900, 14, 6, 5, 72, 0.25, 85),
        ],
    ),
    "ahmedabad": CityConfig(
        city_id="ahmedabad",
        name="Ahmedabad",
        state="Gujarat",
        country="India",
        center_lat=23.0225,
        center_lon=72.5714,
        default_zoom=12,
        climate_zone="Hot Semi-Arid (Extreme Heat Action City)",
        rural_baseline_lst_c=40.2,
        annual_air_temp_mean_c=27.6,
        peak_summer_air_c=44.8,
        monsoon_cooling_c=9.4,
        winter_cooling_c=13.8,
        warming_trend_c_per_yr=0.25,
        population_total=8450000,
        is_primary_validated=False,
        zones=[
            _make_zone("amd", 1, "Naroda GIDC Industrial", 23.0815, 72.6620, 4.2, "Industrial", 50.8, 0.06, 0.43, 18400, 90, 44, 24, 8, 0.84, 54),
            _make_zone("amd", 2, "Vatva GIDC Industrial", 22.9610, 72.6370, 4.4, "Industrial", 50.4, 0.07, 0.41, 19200, 89, 43, 25, 9, 0.86, 51),
            _make_zone("amd", 3, "Odhav Industrial & Mill Belt", 23.0245, 72.6645, 3.6, "Industrial", 49.8, 0.08, 0.40, 26800, 88, 45, 22, 8, 0.88, 53),
            _make_zone("amd", 4, "Bapunagar & Rakhial Dense", 23.0390, 72.6290, 3.1, "High-Density Residential", 49.2, 0.07, 0.40, 38400, 91, 52, 20, 5, 0.91, 52),
            _make_zone("amd", 5, "Old City / Kalupur Walled Core", 23.0285, 72.5965, 2.5, "Dense Commercial", 48.9, 0.06, 0.42, 41200, 94, 55, 21, 3, 0.85, 53),
            _make_zone("amd", 6, "Narol Textile Corridor", 22.9635, 72.5910, 3.8, "Industrial", 49.5, 0.09, 0.38, 22600, 86, 42, 23, 10, 0.87, 49),
            _make_zone("amd", 7, "Nikol Eastern Expansion", 23.0470, 72.6650, 3.5, "High-Density Residential", 48.1, 0.11, 0.35, 28900, 83, 44, 21, 11, 0.74, 54),
            _make_zone("amd", 8, "Maninagar Mixed Urban", 22.9965, 72.6035, 2.9, "Mixed Residential", 47.4, 0.14, 0.32, 29400, 82, 43, 21, 10, 0.62, 52),
            _make_zone("amd", 9, "Chandkheda & Motera", 23.1060, 72.5890, 3.7, "Transit Corridor", 47.2, 0.15, 0.30, 21800, 78, 37, 23, 15, 0.56, 56),
            _make_zone("amd", 10, "SG Highway Commercial", 23.0445, 72.5070, 3.6, "Transit Corridor", 46.8, 0.16, 0.31, 17900, 80, 36, 28, 13, 0.39, 55),
            _make_zone("amd", 11, "Satellite & Jodhpur", 23.0270, 72.5175, 3.1, "Mixed Residential", 46.1, 0.20, 0.27, 23100, 75, 39, 20, 14, 0.38, 54),
            _make_zone("amd", 12, "Prahlad Nagar", 23.0120, 72.5075, 2.9, "Dense Commercial", 46.4, 0.18, 0.29, 20800, 78, 40, 22, 12, 0.35, 53),
            _make_zone("amd", 13, "Navrangpura & University Zone", 23.0370, 72.5565, 3.0, "Institutional", 44.8, 0.28, 0.19, 19400, 66, 33, 19, 21, 0.34, 54),
            _make_zone("amd", 14, "Bopal Peri-Urban West", 23.0335, 72.4645, 4.0, "Peri-Urban", 45.9, 0.21, 0.25, 16200, 69, 34, 19, 23, 0.44, 52),
            _make_zone("amd", 15, "Thaltej & Science City", 23.0580, 72.5020, 3.4, "Mixed Residential", 45.4, 0.24, 0.22, 17400, 67, 34, 18, 22, 0.37, 55),
            _make_zone("amd", 16, "Sabarmati Riverfront & Kankaria Buffer", 23.0195, 72.5785, 3.1, "Urban Green/Water", 41.2, 0.42, -0.04, 8400, 41, 16, 14, 42, 0.41, 48),
        ],
    ),
    "raipur": CityConfig(
        city_id="raipur",
        name="Raipur",
        state="Chhattisgarh",
        country="India",
        center_lat=21.2514,
        center_lon=81.6296,
        default_zoom=12,
        climate_zone="Tropical Wet and Dry (Hot Summer)",
        rural_baseline_lst_c=38.8,
        annual_air_temp_mean_c=26.9,
        peak_summer_air_c=43.5,
        monsoon_cooling_c=10.6,
        winter_cooling_c=12.4,
        warming_trend_c_per_yr=0.22,
        population_total=1720000,
        is_primary_validated=False,
        zones=[
            _make_zone("rpr", 1, "Urla Industrial Area", 21.3045, 81.6150, 4.3, "Industrial", 49.4, 0.07, 0.41, 13200, 88, 42, 24, 10, 0.85, 294),
            _make_zone("rpr", 2, "Siltara Industrial Growth Centre", 21.3510, 81.6560, 4.8, "Industrial", 49.8, 0.08, 0.40, 8900, 84, 38, 25, 14, 0.81, 292),
            _make_zone("rpr", 3, "Gudhiyari & Railway Core", 21.2670, 81.6225, 2.7, "High-Density Residential", 47.6, 0.10, 0.36, 31400, 88, 49, 21, 6, 0.87, 296),
            _make_zone("rpr", 4, "Pandri Textile & Market Hub", 21.2555, 81.6515, 2.8, "Dense Commercial", 47.2, 0.11, 0.36, 26200, 87, 45, 24, 7, 0.69, 298),
            _make_zone("rpr", 5, "Khamtarai & Bhanpuri", 21.2880, 81.6370, 3.4, "Industrial", 48.1, 0.11, 0.35, 21500, 84, 42, 22, 11, 0.83, 295),
            _make_zone("rpr", 6, "Tatibandh NH-53 Corridor", 21.2620, 81.5720, 3.5, "Transit Corridor", 47.0, 0.14, 0.32, 18900, 81, 36, 29, 13, 0.68, 297),
            _make_zone("rpr", 7, "Tikrapara Dense Residential", 21.2245, 81.6375, 2.9, "High-Density Residential", 46.8, 0.13, 0.33, 28700, 84, 47, 19, 8, 0.82, 299),
            _make_zone("rpr", 8, "Telibandha & Marine Drive", 21.2425, 81.6650, 3.0, "Dense Commercial", 45.4, 0.19, 0.27, 21400, 76, 38, 23, 14, 0.51, 298),
            _make_zone("rpr", 9, "Devendra Nagar", 21.2595, 81.6410, 2.6, "Mixed Residential", 45.8, 0.18, 0.28, 22100, 77, 40, 21, 13, 0.52, 298),
            _make_zone("rpr", 10, "Mowa & Vidhan Sabha Road", 21.2785, 81.6745, 3.6, "Peri-Urban", 46.1, 0.19, 0.27, 14600, 70, 33, 21, 22, 0.59, 296),
            _make_zone("rpr", 11, "Bhatagaon South Sector", 21.2130, 81.6155, 3.5, "Peri-Urban", 45.9, 0.21, 0.25, 16800, 69, 34, 20, 23, 0.66, 300),
            _make_zone("rpr", 12, "Shankar Nagar", 21.2550, 81.6675, 2.9, "Mixed Residential", 44.3, 0.27, 0.20, 17900, 65, 34, 18, 21, 0.37, 299),
            _make_zone("rpr", 13, "Civil Lines & Collectorate", 21.2420, 81.6445, 2.8, "Institutional", 43.2, 0.34, 0.14, 12400, 54, 26, 16, 31, 0.32, 298),
            _make_zone("rpr", 14, "Naya Raipur Green Belt", 21.1670, 81.7710, 4.4, "Urban Green/Water", 40.5, 0.49, -0.06, 5100, 32, 13, 12, 54, 0.28, 295),
        ],
    ),
    "jabalpur": CityConfig(
        city_id="jabalpur",
        name="Jabalpur",
        state="Madhya Pradesh",
        country="India",
        center_lat=23.1815,
        center_lon=79.9864,
        default_zoom=12,
        climate_zone="Humid Subtropical (Narmada Basin)",
        rural_baseline_lst_c=37.8,
        annual_air_temp_mean_c=25.6,
        peak_summer_air_c=42.1,
        monsoon_cooling_c=10.4,
        winter_cooling_c=13.9,
        warming_trend_c_per_yr=0.18,
        population_total=1540000,
        is_primary_validated=False,
        zones=[
            _make_zone("jbp", 1, "Adhartal Industrial Estate", 23.2085, 79.9565, 3.8, "Industrial", 47.9, 0.09, 0.38, 16200, 85, 41, 24, 12, 0.80, 404),
            _make_zone("jbp", 2, "Gohalpur & Lordganj Core", 23.1855, 79.9410, 2.5, "High-Density Residential", 46.8, 0.08, 0.39, 33600, 90, 51, 21, 5, 0.88, 411),
            _make_zone("jbp", 3, "Ranjhi Urban & Ordnance Edge", 23.1985, 80.0085, 3.4, "High-Density Residential", 46.2, 0.12, 0.34, 26400, 82, 45, 20, 10, 0.81, 415),
            _make_zone("jbp", 4, "Madan Mahal Transit Hub", 23.1585, 79.9195, 2.8, "Transit Corridor", 46.0, 0.13, 0.33, 24800, 83, 41, 26, 9, 0.72, 416),
            _make_zone("jbp", 5, "Garha & Medical Road", 23.1635, 79.8980, 3.2, "Mixed Residential", 45.4, 0.15, 0.30, 23200, 78, 41, 20, 14, 0.74, 412),
            _make_zone("jbp", 6, "Gorakhpur Commercial", 23.1535, 79.9315, 2.6, "Dense Commercial", 45.6, 0.14, 0.32, 25900, 83, 44, 22, 9, 0.61, 414),
            _make_zone("jbp", 7, "Wright Town & Civic Centre", 23.1665, 79.9355, 2.5, "Dense Commercial", 44.7, 0.18, 0.28, 21400, 79, 41, 22, 12, 0.45, 413),
            _make_zone("jbp", 8, "Vijay Nagar JBP Extension", 23.1850, 79.9080, 3.3, "Mixed Residential", 44.5, 0.20, 0.26, 17800, 73, 37, 20, 18, 0.49, 408),
            _make_zone("jbp", 9, "Napier Town", 23.1645, 79.9465, 2.7, "Mixed Residential", 43.4, 0.27, 0.20, 16900, 66, 35, 18, 20, 0.38, 412),
            _make_zone("jbp", 10, "Sadar & Cantonment", 23.1540, 79.9540, 3.1, "Institutional", 42.1, 0.36, 0.13, 12100, 52, 25, 16, 33, 0.33, 416),
            _make_zone("jbp", 11, "Civil Lines JBP", 23.1715, 79.9595, 2.9, "Institutional", 41.8, 0.39, 0.11, 11400, 49, 24, 15, 35, 0.31, 414),
            _make_zone("jbp", 12, "Khamaria Estate", 23.2045, 80.0410, 3.6, "Institutional", 42.6, 0.34, 0.15, 10800, 53, 25, 16, 34, 0.44, 422),
            _make_zone("jbp", 13, "Tilwara & Narmada Fringe", 23.1185, 79.8825, 3.8, "Peri-Urban", 42.2, 0.37, 0.12, 8200, 44, 20, 14, 43, 0.52, 392),
            _make_zone("jbp", 14, "Dumna Nature Reserve Edge", 23.1745, 80.0490, 4.3, "Urban Green/Water", 38.2, 0.61, -0.17, 2600, 16, 7, 6, 68, 0.24, 448),
        ],
    ),
}


def get_city(city_id: str) -> CityConfig:
    key = city_id.strip().lower()
    if key not in CITY_REGISTRY:
        raise KeyError(f"Unsupported city_id '{city_id}'. Supported: {list(CITY_REGISTRY.keys())}")
    return CITY_REGISTRY[key]


def list_cities() -> List[CityConfig]:
    # Indore first, then alphabetical
    ordered = [CITY_REGISTRY["indore"]] + [
        cfg for cid, cfg in sorted(CITY_REGISTRY.items()) if cid != "indore"
    ]
    return ordered
