/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LabTest } from '../types';

export const AZ_TEST_CATALOG: LabTest[] = [
  {
    "id": "t-aec",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Absolute Eosinophil Count (AEC)",
    "price": 150,
    "active": true,
    "parameters": [
      {
        "id": "p-aec-val",
        "testId": "t-aec",
        "parameterName": "Absolute Eosinophil Count (AEC)",
        "unit": "/cumm",
        "maleRange": "40 - 440",
        "femaleRange": "40 - 440",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Absolute Eosinophil Count is within physiological limits. Eosinophilia may be seen in allergic conditions, bronchial asthma, drug reactions, or parasitic infections."
  },
  {
    "id": "t-afb",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "AFB Sputum Smear",
    "price": 250,
    "active": true,
    "comments": "AFB Sputum Smear (Ziehl-Neelsen stain): No acid-fast bacilli observed in 100 consecutive oil-immersion fields (Grade: Negative).",
    "parameters": [
      {
        "id": "p-afb-afb-result",
        "testId": "t-afb",
        "parameterName": "AFB Result",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-alp",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Alkaline Phosphatase (ALP)",
    "price": 180,
    "active": true,
    "parameters": [
      {
        "id": "p-alp-val",
        "testId": "t-alp",
        "parameterName": "Alkaline Phosphatase (ALP)",
        "unit": "U/L",
        "maleRange": "30 - 120",
        "femaleRange": "30 - 120",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Serum Alkaline Phosphatase within biological reference limits. Elevated levels may indicate hepatobiliary disorders or increased bone turnover."
  },
  {
    "id": "t-allergy-food",
    "type": "TEST",
    "category": "Allergy",
    "testName": "Allergy Panel - Food",
    "price": 3500,
    "active": true,
    "comments": "Food Allergen Panel: Comprehensive screening for common dietary allergens (milk, egg, peanut, wheat, soy, shellfish, fish). Total IgE within normal baseline.",
    "parameters": [
      {
        "id": "p-allergy-food-food-allergen-screen",
        "testId": "t-allergy-food",
        "parameterName": "Food Allergen Screen",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-allergy-inhalant",
    "type": "TEST",
    "category": "Allergy",
    "testName": "Allergy Panel - Inhalant",
    "price": 3500,
    "active": true,
    "comments": "Respiratory Allergen Panel: Inhalant allergy screen evaluating house dust mites, pollen, mold spores, and animal dander sensitivities.",
    "parameters": [
      {
        "id": "p-allergy-inhalant-respiratory-allergen-screen",
        "testId": "t-allergy-inhalant",
        "parameterName": "Respiratory Allergen Screen",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-afp",
    "type": "TEST",
    "category": "Tumor Markers",
    "testName": "Alpha Fetoprotein",
    "price": 900,
    "active": true,
    "comments": "Alpha-Fetoprotein (AFP) is within normal non-elevated limits (< 10 ng/mL).",
    "parameters": [
      {
        "id": "p-afp-afp",
        "testId": "t-afp",
        "parameterName": "AFP",
        "unit": "ng/mL",
        "maleRange": "0-8.5",
        "femaleRange": "0-8.5",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-amylase-lipase",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Amylase & Lipase Profile (Pancreas Panel)",
    "price": 650,
    "active": true,
    "parameters": [
      {
        "id": "p-amylase",
        "testId": "t-amylase-lipase",
        "parameterName": "Serum Amylase",
        "unit": "U/L",
        "maleRange": "28 - 100",
        "femaleRange": "28 - 100",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-lipase-val",
        "testId": "t-amylase-lipase",
        "parameterName": "Serum Lipase",
        "unit": "U/L",
        "maleRange": "13 - 60",
        "femaleRange": "13 - 60",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      }
    ],
    "comments": "Pancreatic enzymes (Serum Amylase and Lipase) are within normal reference range. No serological evidence of acute pancreatitis."
  },
  {
    "id": "t-anemia-profile",
    "type": "PROFILE",
    "category": "Panels",
    "subCategory": "Anemia Profile",
    "testName": "Anemia Profile",
    "price": 1200,
    "active": true,
    "comments": "Anemia Profile: Comprehensive evaluation of red cell indices, iron stores (Ferritin, Serum Iron, TIBC), and vitamins (B12, Folate).",
    "parameters": [
      {
        "id": "p-anemia-profile-hemoglobin",
        "testId": "t-anemia-profile",
        "parameterName": "Hemoglobin",
        "unit": "g/dL",
        "maleRange": "13-17",
        "femaleRange": "12-15",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-anemia-profile-cbc-rbc-indices",
        "testId": "t-anemia-profile",
        "parameterName": "CBC (RBC Indices)",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-anemia-profile-serum-iron",
        "testId": "t-anemia-profile",
        "parameterName": "Serum Iron",
        "unit": "ug/dL",
        "maleRange": "65-175",
        "femaleRange": "50-170",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-anemia-profile-tibc",
        "testId": "t-anemia-profile",
        "parameterName": "TIBC",
        "unit": "ug/dL",
        "maleRange": "250-450",
        "femaleRange": "250-450",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-anemia-profile-serum-ferritin",
        "testId": "t-anemia-profile",
        "parameterName": "Serum Ferritin",
        "unit": "ng/mL",
        "maleRange": "20-250",
        "femaleRange": "10-120",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-anemia-profile-vitamin-b12",
        "testId": "t-anemia-profile",
        "parameterName": "Vitamin B12",
        "unit": "pg/mL",
        "maleRange": "200-900",
        "femaleRange": "200-900",
        "resultType": "Number",
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-anemia-profile-folic-acid",
        "testId": "t-anemia-profile",
        "parameterName": "Folic Acid",
        "unit": "ng/mL",
        "maleRange": "3-17",
        "femaleRange": "3-17",
        "resultType": "Number",
        "parameterOrder": 7,
        "active": true
      }
    ]
  },
  {
    "id": "t-anc-profile",
    "type": "PROFILE",
    "category": "Panels",
    "subCategory": "Antenatal Profile",
    "testName": "Antenatal Profile",
    "price": 1800,
    "active": true,
    "comments": "Antenatal Profile (ANC): Essential prenatal screening including Blood Group, CBC, Blood Glucose, VDRL, HIV, HBsAg, Rubella, and Urine Routine.",
    "parameters": [
      {
        "id": "p-anc-profile-hemoglobin",
        "testId": "t-anc-profile",
        "parameterName": "Hemoglobin",
        "unit": "g/dL",
        "maleRange": "13-17",
        "femaleRange": "12-15",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-anc-profile-blood-group-rh",
        "testId": "t-anc-profile",
        "parameterName": "Blood Group & Rh",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "A+",
          "A-",
          "B+",
          "B-",
          "AB+",
          "AB-",
          "O+",
          "O-"
        ],
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-anc-profile-blood-glucose-random",
        "testId": "t-anc-profile",
        "parameterName": "Blood Glucose Random",
        "unit": "mg/dL",
        "maleRange": "70-140",
        "femaleRange": "70-140",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-anc-profile-hiv",
        "testId": "t-anc-profile",
        "parameterName": "HIV",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-anc-profile-hbsag",
        "testId": "t-anc-profile",
        "parameterName": "HBsAg",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-anc-profile-vdrl",
        "testId": "t-anc-profile",
        "parameterName": "VDRL",
        "unit": "",
        "maleRange": "Non-Reactive",
        "femaleRange": "Non-Reactive",
        "resultType": "Dropdown",
        "resultOptions": [
          "Reactive",
          "Non-Reactive"
        ],
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-anc-profile-urine-routine",
        "testId": "t-anc-profile",
        "parameterName": "Urine Routine",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 7,
        "active": true
      },
      {
        "id": "p-anc-profile-rubella-igg",
        "testId": "t-anc-profile",
        "parameterName": "Rubella IgG",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 8,
        "active": true
      },
      {
        "id": "p-anc-profile-tsh",
        "testId": "t-anc-profile",
        "parameterName": "TSH",
        "unit": "uIU/mL",
        "maleRange": "0.4-4.0",
        "femaleRange": "0.4-4.0",
        "resultType": "Number",
        "parameterOrder": 9,
        "active": true
      }
    ]
  },
  {
    "id": "t-anti-ccp",
    "type": "TEST",
    "category": "Serology & Immunology",
    "testName": "Anti-CCP (Anti-Cyclic Citrullinated Peptide)",
    "price": 950,
    "active": true,
    "parameters": [
      {
        "id": "p-anticcp-val",
        "testId": "t-anti-ccp",
        "parameterName": "Anti-CCP Antibodies",
        "unit": "U/mL",
        "maleRange": "< 17.0",
        "femaleRange": "< 17.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Anti-CCP antibody is Negative (< 17 U/mL). High specificity marker for excluding rheumatoid arthritis in early inflammatory polyarthritis."
  },
  {
    "id": "t-anti-dsdna",
    "type": "TEST",
    "category": "Immunology",
    "testName": "Anti-dsDNA",
    "price": 1800,
    "active": true,
    "comments": "Anti-double stranded DNA (anti-dsDNA) antibodies are Negative (< 25 IU/mL). Highly specific marker against active systemic lupus erythematosus (SLE) nephritis.",
    "parameters": [
      {
        "id": "p-anti-dsdna-anti-dsdna",
        "testId": "t-anti-dsdna",
        "parameterName": "Anti-dsDNA",
        "unit": "IU/mL",
        "maleRange": "<30",
        "femaleRange": "<30",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-anti-hcv",
    "type": "TEST",
    "category": "Serology & Immunology",
    "testName": "Anti-HCV Hepatitis C Rapid Screening",
    "price": 350,
    "active": true,
    "parameters": [
      {
        "id": "p-antihcv-res",
        "testId": "t-anti-hcv",
        "parameterName": "HCV Antibodies (Anti-HCV)",
        "unit": "",
        "maleRange": "Non-Reactive",
        "femaleRange": "Non-Reactive",
        "resultType": "Dropdown",
        "resultOptions": [
          "Non-Reactive (Negative)",
          "Reactive (Positive)"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "HCV antibody rapid immunochromatographic assay is Non-Reactive. No serological evidence of Hepatitis C infection."
  },
  {
    "id": "t-amh",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Anti-Mullerian Hormone",
    "price": 2500,
    "active": true,
    "comments": "Anti-Mullerian Hormone (AMH) level is within normal age-appropriate ovarian reserve range.",
    "parameters": [
      {
        "id": "p-amh-amh",
        "testId": "t-amh",
        "parameterName": "AMH",
        "unit": "ng/mL",
        "maleRange": "1.0-4.5",
        "femaleRange": "1.0-4.5",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-aso",
    "type": "TEST",
    "category": "Serology & Immunology",
    "testName": "Anti-Streptolysin O (ASO Titre Quantitative)",
    "price": 300,
    "active": true,
    "parameters": [
      {
        "id": "p-aso-val",
        "testId": "t-aso",
        "parameterName": "ASO Titre (Quantitative)",
        "unit": "IU/mL",
        "maleRange": "< 200",
        "femaleRange": "< 200",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "ASO titre is within normal reference limits (< 200 IU/mL). No serological evidence of recent post-streptococcal infection or rheumatic fever."
  },
  {
    "id": "t-anti-tg",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Anti-Thyroglobulin Antibody",
    "price": 900,
    "active": true,
    "comments": "Anti-Thyroglobulin (Anti-TG) antibodies are within normal range. No autoimmune thyroglobulin sensitization.",
    "parameters": [
      {
        "id": "p-anti-tg-anti-tg",
        "testId": "t-anti-tg",
        "parameterName": "Anti-TG",
        "unit": "IU/mL",
        "maleRange": "<115",
        "femaleRange": "<115",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-anti-tpo",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Anti-TPO Antibody",
    "price": 900,
    "active": true,
    "comments": "Anti-Thyroid Peroxidase (Anti-TPO) antibody titre is within normal reference limits (< 34 IU/mL). No autoimmune Hashimoto thyroiditis indicated.",
    "parameters": [
      {
        "id": "p-anti-tpo-anti-tpo",
        "testId": "t-anti-tpo",
        "parameterName": "Anti-TPO",
        "unit": "IU/mL",
        "maleRange": "<34",
        "femaleRange": "<34",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ana",
    "type": "PROFILE",
    "category": "Serology & Immunology",
    "testName": "Antinuclear Antibodies (ANA / FANA)",
    "price": 800,
    "active": true,
    "parameters": [
      {
        "id": "p-ana-res",
        "testId": "t-ana",
        "parameterName": "ANA Primary Screen",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Positive/Negative",
        "resultOptions": [
          "Negative",
          "Borderline",
          "Positive"
        ],
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-ana-titre",
        "testId": "t-ana",
        "parameterName": "ANA Titre / Pattern",
        "unit": "",
        "maleRange": "< 1:40 (Negative)",
        "femaleRange": "< 1:40 (Negative)",
        "resultType": "Text",
        "parameterOrder": 2,
        "active": true
      }
    ],
    "comments": "Antinuclear antibody (ANA) screening is Negative (< 1.0). No serological evidence of systemic autoimmune connective tissue disease."
  },
  {
    "id": "t-apo-a1",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Apolipoprotein A1",
    "price": 1200,
    "active": true,
    "comments": "Apolipoprotein A1 (anti-atherogenic HDL constituent) is within desirable cardiovascular protective range.",
    "parameters": [
      {
        "id": "p-apo-a1-apo-a1",
        "testId": "t-apo-a1",
        "parameterName": "Apo A1",
        "unit": "mg/dL",
        "maleRange": "104-202",
        "femaleRange": "108-225",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-apo-b",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Apolipoprotein B",
    "price": 1200,
    "active": true,
    "comments": "Apolipoprotein B (atherogenic particle marker) is within normal limits, correlating with low atherogenic cardiovascular risk.",
    "parameters": [
      {
        "id": "p-apo-b-apo-b",
        "testId": "t-apo-b",
        "parameterName": "Apo B",
        "unit": "mg/dL",
        "maleRange": "66-133",
        "femaleRange": "60-117",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-aptt",
    "type": "TEST",
    "category": "Coagulation",
    "testName": "APTT",
    "price": 350,
    "active": true,
    "comments": "Activated Partial Thromboplastin Time (APTT) within normal reference range. Intrinsic and common coagulation pathway factors show adequate functional activity.",
    "parameters": [
      {
        "id": "p-aptt-aptt",
        "testId": "t-aptt",
        "parameterName": "APTT",
        "unit": "seconds",
        "maleRange": "25-35",
        "femaleRange": "25-35",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-abg",
    "type": "PROFILE",
    "category": "ABG",
    "testName": "Arterial Blood Gas",
    "price": 900,
    "active": true,
    "comments": "Arterial Blood Gas parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-abg-ph",
        "testId": "t-abg",
        "parameterName": "pH",
        "unit": "",
        "maleRange": "7.35-7.45",
        "femaleRange": "7.35-7.45",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-abg-pco2",
        "testId": "t-abg",
        "parameterName": "pCO2",
        "unit": "mmHg",
        "maleRange": "35-45",
        "femaleRange": "35-45",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-abg-po2",
        "testId": "t-abg",
        "parameterName": "pO2",
        "unit": "mmHg",
        "maleRange": "80-100",
        "femaleRange": "80-100",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-abg-hco3",
        "testId": "t-abg",
        "parameterName": "HCO3",
        "unit": "mmol/L",
        "maleRange": "22-26",
        "femaleRange": "22-26",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-abg-base-excess",
        "testId": "t-abg",
        "parameterName": "Base Excess",
        "unit": "mmol/L",
        "maleRange": "-2 to +2",
        "femaleRange": "-2 to +2",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-abg-lactate",
        "testId": "t-abg",
        "parameterName": "Lactate",
        "unit": "mmol/L",
        "maleRange": "0.5-2.2",
        "femaleRange": "0.5-2.2",
        "resultType": "Number",
        "parameterOrder": 6,
        "active": true
      }
    ]
  },
  {
    "id": "t-arthritis-profile",
    "type": "PROFILE",
    "category": "Panels",
    "subCategory": "Arthritis Profile",
    "testName": "Arthritis Profile",
    "price": 1800,
    "active": true,
    "comments": "Arthritis Profile: Evaluates RA factor, Anti-CCP, Uric Acid, ESR, CRP, and Calcium to differentiate inflammatory, degenerative, and metabolic arthropathies.",
    "parameters": [
      {
        "id": "p-arthritis-profile-ra-factor",
        "testId": "t-arthritis-profile",
        "parameterName": "RA Factor",
        "unit": "IU/mL",
        "maleRange": "<14",
        "femaleRange": "<14",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-arthritis-profile-anti-ccp",
        "testId": "t-arthritis-profile",
        "parameterName": "Anti-CCP",
        "unit": "U/mL",
        "maleRange": "<20",
        "femaleRange": "<20",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-arthritis-profile-crp",
        "testId": "t-arthritis-profile",
        "parameterName": "CRP",
        "unit": "mg/L",
        "maleRange": "<6",
        "femaleRange": "<6",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-arthritis-profile-esr",
        "testId": "t-arthritis-profile",
        "parameterName": "ESR",
        "unit": "mm/hr",
        "maleRange": "0-15",
        "femaleRange": "0-20",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-arthritis-profile-uric-acid",
        "testId": "t-arthritis-profile",
        "parameterName": "Uric Acid",
        "unit": "mg/dL",
        "maleRange": "3.5-7.2",
        "femaleRange": "2.6-6.0",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-arthritis-profile-ana",
        "testId": "t-arthritis-profile",
        "parameterName": "ANA",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 6,
        "active": true
      }
    ]
  },
  {
    "id": "t-ascitic",
    "type": "TEST",
    "category": "Clinical Pathology",
    "testName": "Ascitic Fluid Analysis",
    "price": 1000,
    "active": true,
    "comments": "Ascitic Fluid Analysis: Serum-Ascites Albumin Gradient (SAAG) and cytological evaluation completed.",
    "parameters": [
      {
        "id": "p-ascitic-appearance",
        "testId": "t-ascitic",
        "parameterName": "Appearance",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-beta-hcg",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Beta hCG (Quantitative)",
    "price": 900,
    "active": true,
    "comments": "Total Beta-hCG level documented. Correlate clinically with gestational age or clinical indication. Values should be interpreted in conjunction with ultrasound findings.",
    "parameters": [
      {
        "id": "p-beta-hcg-beta-hcg",
        "testId": "t-beta-hcg",
        "parameterName": "Beta hCG",
        "unit": "mIU/mL",
        "maleRange": "<5",
        "femaleRange": "varies",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-bhcg",
    "type": "TEST",
    "category": "Endocrinology & Hormones",
    "testName": "Beta HCG (Total Serum Beta-hCG)",
    "price": 550,
    "active": true,
    "parameters": [
      {
        "id": "p-bhcg-val",
        "testId": "t-bhcg",
        "parameterName": "Total Beta-hCG",
        "unit": "mIU/mL",
        "maleRange": "< 5.0",
        "femaleRange": "< 5.0 (Non-pregnant)",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Total Beta-hCG level documented. Correlate clinically with gestational age or clinical indication. Values should be interpreted in conjunction with ultrasound findings."
  },
  {
    "id": "t-b2m",
    "type": "TEST",
    "category": "Tumor Markers",
    "testName": "Beta-2 Microglobulin",
    "price": 1500,
    "active": true,
    "comments": "Beta-2 Microglobulin is within normal reference limits (1.0 - 2.5 mg/L).",
    "parameters": [
      {
        "id": "p-b2m-b2-microglobulin",
        "testId": "t-b2m",
        "parameterName": "B2 Microglobulin",
        "unit": "mg/L",
        "maleRange": "0.8-2.2",
        "femaleRange": "0.8-2.2",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-bili",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Bilirubin Profile (Total, Direct, Indirect)",
    "price": 220,
    "active": true,
    "parameters": [
      {
        "id": "p-bil-tot",
        "testId": "t-bili",
        "parameterName": "Bilirubin Total",
        "unit": "mg/dL",
        "maleRange": "0.2 - 1.2",
        "femaleRange": "0.2 - 1.2",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-bil-dir",
        "testId": "t-bili",
        "parameterName": "Bilirubin Direct (Conjugated)",
        "unit": "mg/dL",
        "maleRange": "0.0 - 0.3",
        "femaleRange": "0.0 - 0.3",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-bil-ind",
        "testId": "t-bili",
        "parameterName": "Bilirubin Indirect (Unconjugated)",
        "unit": "mg/dL",
        "maleRange": "0.1 - 0.8",
        "femaleRange": "0.1 - 0.8",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      }
    ],
    "comments": "Serum Bilirubin profile (Total, Conjugated, and Unconjugated) is within normal limits. Normal hepatic uptake, conjugation, and biliary excretion."
  },
  {
    "id": "t-biopsy-large",
    "type": "TEST",
    "category": "Histopathology",
    "testName": "Biopsy - Large",
    "price": 3000,
    "active": true,
    "comments": "Histopathological examination of surgical specimen completed. Detailed microscopic tissue architecture evaluated; benign margins intact.",
    "parameters": [
      {
        "id": "p-biopsy-large-histopathology-report",
        "testId": "t-biopsy-large",
        "parameterName": "Histopathology Report",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-biopsy-small",
    "type": "TEST",
    "category": "Histopathology",
    "testName": "Biopsy - Small",
    "price": 1800,
    "active": true,
    "comments": "Histopathological examination: Benign tissue architecture with no cellular dysplasia, atypia, or invasive neoplastic features.",
    "parameters": [
      {
        "id": "p-biopsy-small-histopathology-report",
        "testId": "t-biopsy-small",
        "parameterName": "Histopathology Report",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-bt-ct",
    "type": "PROFILE",
    "category": "Coagulation",
    "testName": "Bleeding Time",
    "price": 100,
    "active": true,
    "comments": "Bleeding Time (Duke's method) and Clotting Time (Capillary tube method) are within normal physiological intervals. Primary and secondary hemostatic mechanisms intact.",
    "parameters": [
      {
        "id": "p-bt-ct-bt",
        "testId": "t-bt-ct",
        "parameterName": "BT",
        "unit": "minutes",
        "maleRange": "2-7",
        "femaleRange": "2-7",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-bt-ct-ct",
        "testId": "t-bt-ct",
        "parameterName": "CT",
        "unit": "minutes",
        "maleRange": "4-9",
        "femaleRange": "4-9",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      }
    ]
  },
  {
    "id": "t-btct",
    "type": "PROFILE",
    "category": "Coagulation & Hematology",
    "testName": "Bleeding Time & Clotting Time (BT / CT)",
    "price": 120,
    "active": true,
    "parameters": [
      {
        "id": "p-bt",
        "testId": "t-btct",
        "parameterName": "Bleeding Time (Duke Method)",
        "unit": "Min:Sec",
        "maleRange": "1:00 - 4:00",
        "femaleRange": "1:00 - 4:00",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-ct",
        "testId": "t-btct",
        "parameterName": "Clotting Time (Lee-White)",
        "unit": "Min:Sec",
        "maleRange": "4:00 - 9:00",
        "femaleRange": "4:00 - 9:00",
        "resultType": "Text",
        "parameterOrder": 2,
        "active": true
      }
    ],
    "comments": "Bleeding Time (Duke's method) and Clotting Time (Capillary tube method) are within normal physiological intervals. Primary and secondary hemostatic mechanisms intact."
  },
  {
    "id": "t-blood-alcohol",
    "type": "TEST",
    "category": "Toxicology",
    "testName": "Blood Alcohol Level",
    "price": 800,
    "active": true,
    "comments": "Blood Alcohol (Ethanol) Level: Negative (< 10 mg/dL). No detectable ethanol in circulation.",
    "parameters": [
      {
        "id": "p-blood-alcohol-ethanol",
        "testId": "t-blood-alcohol",
        "parameterName": "Ethanol",
        "unit": "mg/dL",
        "maleRange": "0",
        "femaleRange": "0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-blood-cs",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "Blood Culture & Sensitivity",
    "price": 800,
    "active": true,
    "comments": "Blood Culture & Sensitivity: Incubated in automated blood culture system for 5 days. No aerobic or anaerobic bacterial growth detected. Specimen remains sterile.",
    "parameters": [
      {
        "id": "p-blood-cs-organism-isolated",
        "testId": "t-blood-cs",
        "parameterName": "Organism Isolated",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-fbs",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Blood Glucose (Fasting - FBS)",
    "price": 80,
    "active": true,
    "comments": "Fasting blood glucose within normal physiological limits (70-99 mg/dL). Normal fasting glycemic regulation.",
    "parameters": [
      {
        "id": "p-fbs",
        "testId": "t-fbs",
        "parameterName": "Blood Glucose Fasting",
        "unit": "mg/dL",
        "maleRange": "70 - 99",
        "femaleRange": "70 - 99",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ppbs",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Blood Glucose (Post-Prandial - PPBS)",
    "price": 80,
    "active": true,
    "comments": "Post-prandial blood glucose within normal physiological limits (< 140 mg/dL). Normal post-prandial insulin response.",
    "parameters": [
      {
        "id": "p-ppbs",
        "testId": "t-ppbs",
        "parameterName": "Blood Glucose Post-Prandial",
        "unit": "mg/dL",
        "maleRange": "80 - 140",
        "femaleRange": "80 - 140",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-ppbs-glucose-pp",
        "testId": "t-ppbs",
        "parameterName": "Glucose PP",
        "unit": "mg/dL",
        "maleRange": "70-140",
        "femaleRange": "70-140",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      }
    ]
  },
  {
    "id": "t-rbs",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Blood Glucose (Random - RBS)",
    "price": 70,
    "active": true,
    "comments": "Random blood glucose level within non-diabetic reference range. Clinical correlation with fasting duration advised.",
    "parameters": [
      {
        "id": "p-rbs",
        "testId": "t-rbs",
        "parameterName": "Blood Glucose Random",
        "unit": "mg/dL",
        "maleRange": "70 - 140",
        "femaleRange": "70 - 140",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-blood-group",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Blood Group & Rh Typing",
    "price": 100,
    "active": true,
    "comments": "ABO and Rh(D) grouping determined by standard cell and serum grouping methods. Blood grouping confirmed.",
    "parameters": [
      {
        "id": "p-blood-group-blood-group",
        "testId": "t-blood-group",
        "parameterName": "Blood Group",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "A+",
          "A-",
          "B+",
          "B-",
          "AB+",
          "AB-",
          "O+",
          "O-"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-bgroup",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Blood Group ABO & Rh Typing",
    "price": 100,
    "active": true,
    "parameters": [
      {
        "id": "p-bg",
        "testId": "t-bgroup",
        "parameterName": "ABO & Rh Blood Group",
        "unit": "",
        "maleRange": "A+ / B+ / O+ / AB+",
        "femaleRange": "A+ / B+ / O+ / AB+",
        "resultType": "Dropdown",
        "resultOptions": [
          "A Positive (A+)",
          "A Negative (A-)",
          "B Positive (B+)",
          "B Negative (B-)",
          "O Positive (O+)",
          "O Negative (O-)",
          "AB Positive (AB+)",
          "AB Negative (AB-)"
        ],
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-rh-factor",
        "testId": "t-bgroup",
        "parameterName": "Rh Factor",
        "unit": "",
        "maleRange": "Positive",
        "femaleRange": "Positive",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 2,
        "active": true
      }
    ],
    "comments": "ABO and Rh(D) grouping determined by standard cell and serum grouping methods. Blood grouping confirmed."
  },
  {
    "id": "t-urea",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Blood Urea",
    "price": 100,
    "active": true,
    "comments": "Blood Urea parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-urea-urea",
        "testId": "t-urea",
        "parameterName": "Urea",
        "unit": "mg/dL",
        "maleRange": "15-40",
        "femaleRange": "15-40",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-urea-bun",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Blood Urea & BUN Profile",
    "price": 180,
    "active": true,
    "parameters": [
      {
        "id": "p-b-urea",
        "testId": "t-urea-bun",
        "parameterName": "Blood Urea",
        "unit": "mg/dL",
        "maleRange": "15 - 45",
        "femaleRange": "15 - 45",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-b-bun",
        "testId": "t-urea-bun",
        "parameterName": "Blood Urea Nitrogen (BUN)",
        "unit": "mg/dL",
        "maleRange": "7 - 20",
        "femaleRange": "7 - 20",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      }
    ],
    "comments": "Blood Urea and Blood Urea Nitrogen (BUN) levels are within expected reference range. Normal renal filtration and nitrogen excretion."
  },
  {
    "id": "t-bun",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Blood Urea Nitrogen",
    "price": 100,
    "active": true,
    "comments": "Blood Urea Nitrogen (BUN) is within normal reference intervals, indicating normal glomerular filtration and protein metabolism.",
    "parameters": [
      {
        "id": "p-bun-bun",
        "testId": "t-bun",
        "parameterName": "BUN",
        "unit": "mg/dL",
        "maleRange": "7-20",
        "femaleRange": "7-20",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-bone-profile",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Bone & Mineral Profile",
    "price": 900,
    "active": true,
    "parameters": [
      {
        "id": "p-bone-ca",
        "testId": "t-bone-profile",
        "parameterName": "Serum Calcium Total",
        "unit": "mg/dL",
        "maleRange": "8.5 - 10.5",
        "femaleRange": "8.5 - 10.5",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-bone-corr-ca",
        "testId": "t-bone-profile",
        "parameterName": "Corrected Calcium",
        "unit": "mg/dL",
        "maleRange": "8.5 - 10.2",
        "femaleRange": "8.5 - 10.2",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-bone-phos",
        "testId": "t-bone-profile",
        "parameterName": "Serum Phosphorus (Inorganic)",
        "unit": "mg/dL",
        "maleRange": "2.5 - 4.5",
        "femaleRange": "2.5 - 4.5",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-bone-alp",
        "testId": "t-bone-profile",
        "parameterName": "Alkaline Phosphatase (ALP)",
        "unit": "U/L",
        "maleRange": "30 - 120",
        "femaleRange": "30 - 120",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-bone-vitd",
        "testId": "t-bone-profile",
        "parameterName": "Vitamin D Total (25-OH)",
        "unit": "ng/mL",
        "maleRange": "30.0 - 100.0",
        "femaleRange": "30.0 - 100.0",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      }
    ],
    "comments": "Serum Calcium, Inorganic Phosphorus, and Alkaline Phosphatase within reference range. Normal bone and mineral metabolism."
  },
  {
    "id": "t-bone-marrow",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Bone Marrow Aspiration",
    "price": 3000,
    "active": true,
    "comments": "Bone marrow aspirate shows adequate cellularity with preserved trilineage hematopoiesis. Erythroid and myeloid maturation sequences appear orderly. Megakaryocytes are present in adequate numbers.",
    "parameters": [
      {
        "id": "p-bone-marrow-bm-findings",
        "testId": "t-bone-marrow",
        "parameterName": "BM Findings",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-brucella",
    "type": "TEST",
    "category": "Serology",
    "testName": "Brucella Antibody",
    "price": 700,
    "active": true,
    "comments": "Brucella antibody screen is Negative. No agglutination detected for Brucella abortus or melitensis.",
    "parameters": [
      {
        "id": "p-brucella-brucella-agglutination",
        "testId": "t-brucella",
        "parameterName": "Brucella Agglutination",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-c-anca",
    "type": "TEST",
    "category": "Immunology",
    "testName": "C-ANCA",
    "price": 2000,
    "active": true,
    "comments": "c-ANCA (PR3) antibody is Negative. No serological evidence of granulomatosis with polyangiitis (Wegener's).",
    "parameters": [
      {
        "id": "p-c-anca-c-anca",
        "testId": "t-c-anca",
        "parameterName": "C-ANCA",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-cpeptide",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "C-Peptide",
    "price": 1200,
    "active": true,
    "comments": "C-Peptide level within normal limits, reflecting preserved endogenous pancreatic insulin secretion and beta-cell reserve.",
    "parameters": [
      {
        "id": "p-cpeptide-c-peptide",
        "testId": "t-cpeptide",
        "parameterName": "C-Peptide",
        "unit": "ng/mL",
        "maleRange": "0.8-3.1",
        "femaleRange": "0.8-3.1",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-crp",
    "type": "TEST",
    "category": "Serology & Immunology",
    "testName": "C-Reactive Protein (CRP Quantitative)",
    "price": 350,
    "active": true,
    "parameters": [
      {
        "id": "p-crp-val",
        "testId": "t-crp",
        "parameterName": "C-Reactive Protein (CRP)",
        "unit": "mg/L",
        "maleRange": "< 6.0",
        "femaleRange": "< 6.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "C-Reactive Protein (CRP) is within normal reference range (< 6.0 mg/L). No acute inflammatory response, acute infection, or active tissue necrosis indicated."
  },
  {
    "id": "t-ca15-3",
    "type": "TEST",
    "category": "Tumor Markers",
    "testName": "CA 15-3",
    "price": 1200,
    "active": true,
    "comments": "Cancer Antigen 15-3 (CA 15-3) is within normal baseline limits (< 30 U/mL).",
    "parameters": [
      {
        "id": "p-ca15-3-ca-15-3",
        "testId": "t-ca15-3",
        "parameterName": "CA 15-3",
        "unit": "U/mL",
        "maleRange": "0-30",
        "femaleRange": "0-30",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ca19-9",
    "type": "TEST",
    "category": "Tumor Markers",
    "testName": "CA 19-9",
    "price": 1200,
    "active": true,
    "comments": "Carbohydrate Antigen 19-9 (CA 19-9) is within normal limits (< 37 U/mL).",
    "parameters": [
      {
        "id": "p-ca19-9-ca-19-9",
        "testId": "t-ca19-9",
        "parameterName": "CA 19-9",
        "unit": "U/mL",
        "maleRange": "0-37",
        "femaleRange": "0-37",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ca125",
    "type": "TEST",
    "category": "Tumor Markers",
    "testName": "CA-125",
    "price": 1200,
    "active": true,
    "comments": "Cancer Antigen 125 (CA-125) is within normal reference range (< 35 U/mL).",
    "parameters": [
      {
        "id": "p-ca125-ca-125",
        "testId": "t-ca125",
        "parameterName": "CA-125",
        "unit": "U/mL",
        "maleRange": "0-35",
        "femaleRange": "0-35",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-calcium",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Calcium (Serum Total & Corrected)",
    "price": 180,
    "active": true,
    "comments": "Total serum calcium levels within physiological biological reference interval. Clinical correlation with albumin status recommended.",
    "parameters": [
      {
        "id": "p-ca-tot",
        "testId": "t-calcium",
        "parameterName": "Serum Calcium Total",
        "unit": "mg/dL",
        "maleRange": "8.5 - 10.5",
        "femaleRange": "8.5 - 10.5",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-ca-corr",
        "testId": "t-calcium",
        "parameterName": "Corrected Calcium",
        "unit": "mg/dL",
        "maleRange": "8.5 - 10.2",
        "femaleRange": "8.5 - 10.2",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      }
    ]
  },
  {
    "id": "t-cea",
    "type": "TEST",
    "category": "Tumor Markers",
    "testName": "Carcinoembryonic Antigen",
    "price": 900,
    "active": true,
    "comments": "Carcinoembryonic Antigen (CEA) is within normal limits (< 5.0 ng/mL in non-smokers). No tumor marker elevation.",
    "parameters": [
      {
        "id": "p-cea-cea",
        "testId": "t-cea",
        "parameterName": "CEA",
        "unit": "ng/mL",
        "maleRange": "0-3",
        "femaleRange": "0-3",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-cardiac-enzymes",
    "type": "PROFILE",
    "category": "Cardiac Markers",
    "testName": "Cardiac Enzymes (CPK Total & CK-MB)",
    "price": 650,
    "active": true,
    "parameters": [
      {
        "id": "p-cpk-tot",
        "testId": "t-cardiac-enzymes",
        "parameterName": "Creatine Kinase Total (CPK / CK)",
        "unit": "U/L",
        "maleRange": "39 - 308",
        "femaleRange": "26 - 192",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-ck-mb",
        "testId": "t-cardiac-enzymes",
        "parameterName": "CK-MB (Cardiac Isoenzyme)",
        "unit": "U/L",
        "maleRange": "< 25.0",
        "femaleRange": "< 25.0",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      }
    ],
    "comments": "Creatine Kinase (CPK Total) and CK-MB are within normal limits. No biochemical evidence of acute myocardial necrosis or acute muscle injury."
  },
  {
    "id": "t-cbnaat",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "CBNAAT (TB PCR)",
    "price": 2200,
    "active": true,
    "comments": "CBNAAT (GeneXpert MTB/RIF): Mycobacterium tuberculosis NOT DETECTED. Rifampicin resistance not applicable.",
    "parameters": [
      {
        "id": "p-cbnaat-mtb-detection",
        "testId": "t-cbnaat",
        "parameterName": "MTB Detection",
        "unit": "",
        "maleRange": "Not Detected",
        "femaleRange": "Not Detected",
        "resultType": "Dropdown",
        "resultOptions": [
          "Detected",
          "Not Detected"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-chikungunya",
    "type": "TEST",
    "category": "Serology",
    "testName": "Chikungunya IgM",
    "price": 700,
    "active": true,
    "comments": "Chikungunya IgM antibodies are Negative. No evidence of acute Chikungunya arbovirus infection.",
    "parameters": [
      {
        "id": "p-chikungunya-chikungunya-igm",
        "testId": "t-chikungunya",
        "parameterName": "Chikungunya IgM",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ck-mb",
    "type": "TEST",
    "category": "Cardiac Markers",
    "testName": "CK-MB",
    "price": 600,
    "active": true,
    "comments": "Creatine Kinase-MB isoenzyme is within normal limits. Myocardial enzyme activity is non-elevated.",
    "parameters": [
      {
        "id": "p-ck-mb-ck-mb",
        "testId": "t-ck-mb",
        "parameterName": "CK-MB",
        "unit": "U/L",
        "maleRange": "0-25",
        "femaleRange": "0-25",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-coag",
    "type": "PROFILE",
    "category": "Coagulation & Hematology",
    "testName": "Coagulation Profile (PT / INR / APTT)",
    "price": 450,
    "active": true,
    "parameters": [
      {
        "id": "p-pt-patient",
        "testId": "t-coag",
        "parameterName": "Prothrombin Time (Patient PT)",
        "unit": "Seconds",
        "maleRange": "11.0 - 15.0",
        "femaleRange": "11.0 - 15.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-pt-control",
        "testId": "t-coag",
        "parameterName": "Prothrombin Time (Control PT)",
        "unit": "Seconds",
        "maleRange": "12.0 - 13.0",
        "femaleRange": "12.0 - 13.0",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-pt-inr",
        "testId": "t-coag",
        "parameterName": "International Normalized Ratio (INR)",
        "unit": "",
        "maleRange": "0.8 - 1.2",
        "femaleRange": "0.8 - 1.2",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-aptt",
        "testId": "t-coag",
        "parameterName": "Activated Partial Thromboplastin Time (APTT)",
        "unit": "Seconds",
        "maleRange": "26.0 - 38.0",
        "femaleRange": "26.0 - 38.0",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      }
    ],
    "comments": "Prothrombin Time, INR, and Activated Partial Thromboplastin Time (APTT) are within reference range. Normal extrinsic and intrinsic coagulation pathways."
  },
  {
    "id": "t-c3",
    "type": "TEST",
    "category": "Immunology",
    "testName": "Complement C3",
    "price": 800,
    "active": true,
    "comments": "Complement Component C3 is within normal immunological limits (90 - 180 mg/dL). No complement consumption.",
    "parameters": [
      {
        "id": "p-c3-c3",
        "testId": "t-c3",
        "parameterName": "C3",
        "unit": "mg/dL",
        "maleRange": "90-180",
        "femaleRange": "90-180",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-c4",
    "type": "TEST",
    "category": "Immunology",
    "testName": "Complement C4",
    "price": 800,
    "active": true,
    "comments": "Complement Component C4 is within normal limits (10 - 40 mg/dL). No classical complement pathway activation.",
    "parameters": [
      {
        "id": "p-c4-c4",
        "testId": "t-c4",
        "parameterName": "C4",
        "unit": "mg/dL",
        "maleRange": "10-40",
        "femaleRange": "10-40",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-cbc",
    "type": "PROFILE",
    "category": "Hematology",
    "testName": "Complete Blood Counts (CBC)",
    "price": 300,
    "active": true,
    "comments": "CBC comprises of estimation of the cellular components of blood including RBCs, WBCs and Platelets. Mean corpuscular volume (MCV) is a measure of the size of the average RBC, MCH is a measure of the hemoglobin content of the average RBC and MCHC is the hemoglobin concentration per RBC. The red cell distribution width (RDW/ROW) is a measure of the degree of variation in RBC size (anisocytosis) and is helpful in distinguishing between some anemias. CBC examination is used as a screening tool to confirm a hematologic disorder, to establish or rule out a diagnosis, to detect an unsuspected hematologic disorder, or to monitor effects of radiation or chemotherapy. Abnormal results may be due to a primary disorder of the cell-producing organs or an underlying disease. Results should be interpreted in conjunction with the patient's clinical picture and appropriate additional testing performed.",
    "parameters": [
      {
        "id": "p-hb",
        "testId": "t-cbc",
        "parameterName": "Hemoglobin (Hb)",
        "unit": "g/dL",
        "maleRange": "13.0 - 17.0",
        "femaleRange": "12.0 - 15.0",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-tlc",
        "testId": "t-cbc",
        "parameterName": "Total Leucocytes Count (TLC)",
        "unit": "/cumm",
        "maleRange": "4000 - 11000",
        "femaleRange": "4000 - 11000",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-dlc-heading",
        "testId": "t-cbc",
        "parameterName": "Differential Leukocyte Count (DLC)",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Heading",
        "parameterType": "HEADING",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-neut",
        "testId": "t-cbc",
        "parameterName": "Neutrophils",
        "unit": "%",
        "maleRange": "40 - 75",
        "femaleRange": "40 - 75",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-lymph",
        "testId": "t-cbc",
        "parameterName": "Lymphocytes",
        "unit": "%",
        "maleRange": "20 - 45",
        "femaleRange": "20 - 45",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-eos",
        "testId": "t-cbc",
        "parameterName": "Eosinophils",
        "unit": "%",
        "maleRange": "1 - 6",
        "femaleRange": "1 - 6",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-mono",
        "testId": "t-cbc",
        "parameterName": "Monocytes",
        "unit": "%",
        "maleRange": "2 - 10",
        "femaleRange": "2 - 10",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 7,
        "active": true
      },
      {
        "id": "p-baso",
        "testId": "t-cbc",
        "parameterName": "Basophils",
        "unit": "%",
        "maleRange": "0 - 1",
        "femaleRange": "0 - 1",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationType": "BALANCE",
        "calculationFormula": "100 - (N + L + E + M)",
        "parameterOrder": 8,
        "active": true
      },
      {
        "id": "p-plt",
        "testId": "t-cbc",
        "parameterName": "Platelet Counts",
        "unit": "Lakh/cumm",
        "maleRange": "1.50 - 4.50",
        "femaleRange": "1.50 - 4.50",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 9,
        "active": true
      },
      {
        "id": "p-rbc",
        "testId": "t-cbc",
        "parameterName": "Total RBC Counts",
        "unit": "mil/cumm",
        "maleRange": "4.5 - 5.5",
        "femaleRange": "3.8 - 4.8",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 10,
        "active": true
      },
      {
        "id": "p-pcv",
        "testId": "t-cbc",
        "parameterName": "Hematocrit (HCT/PCV)",
        "unit": "%",
        "maleRange": "40.0 - 50.0",
        "femaleRange": "36.0 - 46.0",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 11,
        "active": true
      },
      {
        "id": "p-mcv",
        "testId": "t-cbc",
        "parameterName": "Mean Corpuscular Volume (MCV)",
        "unit": "fL",
        "maleRange": "80.0 - 100.0",
        "femaleRange": "80.0 - 100.0",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "(HCT × 10) / RBC",
        "parameterOrder": 12,
        "active": true
      },
      {
        "id": "p-mch",
        "testId": "t-cbc",
        "parameterName": "Mean Cell Hb (MCH)",
        "unit": "pg",
        "maleRange": "27.0 - 32.0",
        "femaleRange": "27.0 - 32.0",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "(Hb × 10) / RBC",
        "parameterOrder": 13,
        "active": true
      },
      {
        "id": "p-mchc",
        "testId": "t-cbc",
        "parameterName": "Mean Cell Hb Concentration (MCHC)",
        "unit": "g/dL",
        "maleRange": "32.0 - 36.0",
        "femaleRange": "32.0 - 36.0",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "(Hb × 100) / HCT",
        "parameterOrder": 14,
        "active": true
      },
      {
        "id": "p-rdw-cv",
        "testId": "t-cbc",
        "parameterName": "R.D.W. - CV",
        "unit": "%",
        "maleRange": "11.5 - 14.5",
        "femaleRange": "11.5 - 14.5",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 15,
        "active": true
      },
      {
        "id": "p-rdw-sd",
        "testId": "t-cbc",
        "parameterName": "R.D.W. - SD",
        "unit": "fL",
        "maleRange": "39.0 - 46.0",
        "femaleRange": "39.0 - 46.0",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 16,
        "active": true
      },
      {
        "id": "p-anc",
        "testId": "t-cbc",
        "parameterName": "Absolute Neutrophil Count (ANC)",
        "unit": "/cumm",
        "maleRange": "2000 - 7000",
        "femaleRange": "2000 - 7000",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "TLC × Neutrophils / 100",
        "parameterOrder": 17,
        "active": false
      },
      {
        "id": "p-alc",
        "testId": "t-cbc",
        "parameterName": "Absolute Lymphocyte Count (ALC)",
        "unit": "/cumm",
        "maleRange": "1000 - 3000",
        "femaleRange": "1000 - 3000",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "TLC × Lymphocytes / 100",
        "parameterOrder": 18,
        "active": false
      },
      {
        "id": "p-aec",
        "testId": "t-cbc",
        "parameterName": "Absolute Eosinophil Count (AEC)",
        "unit": "/cumm",
        "maleRange": "40 - 440",
        "femaleRange": "40 - 440",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "TLC × Eosinophils / 100",
        "parameterOrder": 19,
        "active": false
      },
      {
        "id": "p-amc",
        "testId": "t-cbc",
        "parameterName": "Absolute Monocyte Count (AMC)",
        "unit": "/cumm",
        "maleRange": "200 - 1000",
        "femaleRange": "200 - 1000",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "TLC × Monocytes / 100",
        "parameterOrder": 20,
        "active": false
      },
      {
        "id": "p-abc",
        "testId": "t-cbc",
        "parameterName": "Absolute Basophil Count (ABC)",
        "unit": "/cumm",
        "maleRange": "0 - 100",
        "femaleRange": "0 - 100",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "TLC × Basophils / 100",
        "parameterOrder": 21,
        "active": false
      },
      {
        "id": "p-rbc-indices-heading",
        "testId": "t-cbc",
        "parameterName": "RBC Indices",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Heading",
        "parameterType": "HEADING",
        "parameterOrder": 22,
        "active": false
      },
      {
        "id": "p-mentzer",
        "testId": "t-cbc",
        "parameterName": "Mentzer Index",
        "unit": "Ratio",
        "maleRange": "> 13.0",
        "femaleRange": "> 13.0",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "MCV / RBC",
        "parameterOrder": 23,
        "active": false
      },
      {
        "id": "p-nlr",
        "testId": "t-cbc",
        "parameterName": "NLR (Neutrophil-Lymphocyte Ratio)",
        "unit": "Ratio",
        "maleRange": "1.0 - 3.0",
        "femaleRange": "1.0 - 3.0",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "Neutrophils / Lymphocytes",
        "parameterOrder": 24,
        "active": false
      },
      {
        "id": "p-plr",
        "testId": "t-cbc",
        "parameterName": "PLR (Platelet-Lymphocyte Ratio)",
        "unit": "Ratio",
        "maleRange": "100.0 - 200.0",
        "femaleRange": "100.0 - 200.0",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "Platelet Count / Absolute Lymphocyte Count",
        "parameterOrder": 25,
        "active": false
      },
      {
        "id": "p-pct",
        "testId": "t-cbc",
        "parameterName": "PCT (Plateletcrit)",
        "unit": "%",
        "maleRange": "0.19 - 0.38",
        "femaleRange": "0.19 - 0.38",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "(Platelet × MPV) / 100",
        "parameterOrder": 26,
        "active": false
      },
      {
        "id": "p-mpv",
        "testId": "t-cbc",
        "parameterName": "MPV (Mean Platelet Volume)",
        "unit": "fL",
        "maleRange": "7.5 - 11.5",
        "femaleRange": "7.5 - 11.5",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 27,
        "active": false
      },
      {
        "id": "p-pdw",
        "testId": "t-cbc",
        "parameterName": "PDW (Platelet Distribution Width)",
        "unit": "%",
        "maleRange": "9.0 - 17.0",
        "femaleRange": "9.0 - 17.0",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 28,
        "active": false
      },
      {
        "id": "p-plcr",
        "testId": "t-cbc",
        "parameterName": "P-LCR (Platelet Large Cell Ratio)",
        "unit": "%",
        "maleRange": "15.0 - 45.0",
        "femaleRange": "15.0 - 45.0",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 29,
        "active": false
      },
      {
        "id": "p-plcc",
        "testId": "t-cbc",
        "parameterName": "P-LCC (Platelet Large Cell Count)",
        "unit": "/cumm",
        "maleRange": "30000 - 90000",
        "femaleRange": "30000 - 90000",
        "resultType": "Number",
        "parameterType": "AUTO_CALCULATED",
        "calculationFormula": "(Platelet × P-LCR) / 100",
        "parameterOrder": 30,
        "active": false
      },
      {
        "id": "p-esr",
        "testId": "t-cbc",
        "parameterName": "ESR (Westergren Method)",
        "unit": "mm/1st hr",
        "maleRange": "0 - 15",
        "femaleRange": "0 - 20",
        "resultType": "Number",
        "parameterType": "FILLABLE",
        "parameterOrder": 31,
        "active": false
      },
      {
        "id": "p-cbc-wbc",
        "testId": "t-cbc",
        "parameterName": "WBC",
        "unit": "cells/cumm",
        "maleRange": "4000-11000",
        "femaleRange": "4000-11000",
        "resultType": "Number",
        "parameterOrder": 32,
        "active": false
      },
      {
        "id": "p-cbc-rdw",
        "testId": "t-cbc",
        "parameterName": "RDW",
        "unit": "%",
        "maleRange": "11.5-14.5",
        "femaleRange": "11.5-14.5",
        "resultType": "Number",
        "parameterOrder": 33,
        "active": false
      }
    ],
    "subCategory": "CBC"
  },
  {
    "id": "t-coombs-direct",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Coombs Test Direct",
    "price": 400,
    "active": true,
    "comments": "Direct Antiglobulin Test (DAT / Direct Coombs) is Negative. No in vivo coating of patient red blood cells with IgG antibodies or complement components detected.",
    "parameters": [
      {
        "id": "p-coombs-direct-dct",
        "testId": "t-coombs-direct",
        "parameterName": "DCT",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-coombs-indirect",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Coombs Test Indirect",
    "price": 400,
    "active": true,
    "comments": "Indirect Antiglobulin Test (IAT / Indirect Coombs) is Negative. No circulating atypical irregular red cell antibodies identified in patient serum.",
    "parameters": [
      {
        "id": "p-coombs-indirect-ict",
        "testId": "t-coombs-indirect",
        "parameterName": "ICT",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-covid-antigen",
    "type": "TEST",
    "category": "Serology",
    "testName": "COVID-19 Rapid Antigen",
    "price": 300,
    "active": true,
    "comments": "COVID-19 Rapid Antigen Test: Negative. SARS-CoV-2 nucleocapsid antigen not detected.",
    "parameters": [
      {
        "id": "p-covid-antigen-sars-cov-2-antigen",
        "testId": "t-covid-antigen",
        "parameterName": "SARS-CoV-2 Antigen",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-covid-rtpcr",
    "type": "TEST",
    "category": "Serology",
    "testName": "COVID-19 RT-PCR",
    "price": 900,
    "active": true,
    "comments": "COVID-19 Real-Time RT-PCR: Negative for SARS-CoV-2 viral RNA. Target genes (E/N/RdRp/ORF1ab) not detected.",
    "parameters": [
      {
        "id": "p-covid-rtpcr-sars-cov-2-rna",
        "testId": "t-covid-rtpcr",
        "parameterName": "SARS-CoV-2 RNA",
        "unit": "",
        "maleRange": "Not Detected",
        "femaleRange": "Not Detected",
        "resultType": "Dropdown",
        "resultOptions": [
          "Detected",
          "Not Detected"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-cpk-total",
    "type": "TEST",
    "category": "Cardiac Markers",
    "testName": "CPK Total",
    "price": 300,
    "active": true,
    "comments": "Total CPK is within normal muscular enzyme range. No skeletal or cardiac muscle injury detected.",
    "parameters": [
      {
        "id": "p-cpk-total-cpk",
        "testId": "t-cpk-total",
        "parameterName": "CPK",
        "unit": "U/L",
        "maleRange": "25-200",
        "femaleRange": "25-200",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-creat",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Creatinine (Serum)",
    "price": 120,
    "active": true,
    "parameters": [
      {
        "id": "p-creat-val",
        "testId": "t-creat",
        "parameterName": "Serum Creatinine",
        "unit": "mg/dL",
        "maleRange": "0.7 - 1.3",
        "femaleRange": "0.6 - 1.1",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Serum Creatinine is within physiological limits, indicating normal glomerular filtration rate and renal excretory function."
  },
  {
    "id": "t-csf",
    "type": "PROFILE",
    "category": "Clinical Pathology",
    "testName": "CSF Analysis",
    "price": 1200,
    "active": true,
    "comments": "Cerebrospinal Fluid (CSF) Analysis shows normal pressure, clear colorless appearance, normal protein and glucose levels, and normal cell count (< 5 WBC/uL). Normal sterile central nervous system fluid.",
    "parameters": [
      {
        "id": "p-csf-colour",
        "testId": "t-csf",
        "parameterName": "Colour",
        "unit": "",
        "maleRange": "Clear",
        "femaleRange": "Clear",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-csf-cell-count",
        "testId": "t-csf",
        "parameterName": "Cell Count",
        "unit": "cells/cumm",
        "maleRange": "0-5",
        "femaleRange": "0-5",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-csf-protein",
        "testId": "t-csf",
        "parameterName": "Protein",
        "unit": "mg/dL",
        "maleRange": "15-45",
        "femaleRange": "15-45",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-csf-glucose",
        "testId": "t-csf",
        "parameterName": "Glucose",
        "unit": "mg/dL",
        "maleRange": "40-70",
        "femaleRange": "40-70",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      }
    ]
  },
  {
    "id": "t-cystatin-c",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Cystatin C",
    "price": 2000,
    "active": true,
    "comments": "Serum Cystatin C is within normal reference range, reflecting normal glomerular filtration rate independent of muscle mass and dietary protein intake.",
    "parameters": [
      {
        "id": "p-cystatin-c-cystatin-c",
        "testId": "t-cystatin-c",
        "parameterName": "Cystatin C",
        "unit": "mg/L",
        "maleRange": "0.5-1.0",
        "femaleRange": "0.5-1.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ddimer",
    "type": "TEST",
    "category": "Coagulation & Hematology",
    "testName": "D-Dimer (Quantitative Thrombosis Marker)",
    "price": 900,
    "active": true,
    "parameters": [
      {
        "id": "p-ddimer-val",
        "testId": "t-ddimer",
        "parameterName": "D-Dimer Fibrin Degradation",
        "unit": "ng/mL FEU",
        "maleRange": "< 500",
        "femaleRange": "< 500",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "D-Dimer level is within normal reference interval (< 0.50 ug/mL FEU). High negative predictive value to exclude acute deep vein thrombosis (DVT) and pulmonary embolism (PE)."
  },
  {
    "id": "t-dengue-duo",
    "type": "PROFILE",
    "category": "Serology & Immunology",
    "testName": "Dengue Duo Serology (NS1 Antigen, IgG, IgM)",
    "price": 650,
    "active": true,
    "parameters": [
      {
        "id": "p-dns1",
        "testId": "t-dengue-duo",
        "parameterName": "Dengue NS1 Antigen Rapid",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Positive/Negative",
        "resultOptions": [
          "Negative",
          "Positive"
        ],
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-digm",
        "testId": "t-dengue-duo",
        "parameterName": "Dengue IgM Antibodies (Primary)",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Positive/Negative",
        "resultOptions": [
          "Negative",
          "Positive"
        ],
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-digg",
        "testId": "t-dengue-duo",
        "parameterName": "Dengue IgG Antibodies (Secondary)",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Positive/Negative",
        "resultOptions": [
          "Negative",
          "Positive"
        ],
        "parameterOrder": 3,
        "active": true
      }
    ],
    "comments": "Dengue NS1 Antigen, Dengue IgM, and Dengue IgG antibodies evaluated. Correlate with day of fever and clinical signs."
  },
  {
    "id": "t-dengue-igg",
    "type": "TEST",
    "category": "Serology",
    "testName": "Dengue IgG",
    "price": 400,
    "active": true,
    "comments": "Dengue IgG antibodies negative. No serological evidence of prior flavivirus dengue infection.",
    "parameters": [
      {
        "id": "p-dengue-igg-dengue-igg",
        "testId": "t-dengue-igg",
        "parameterName": "Dengue IgG",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-dengue-igm",
    "type": "TEST",
    "category": "Serology",
    "testName": "Dengue IgM",
    "price": 400,
    "active": true,
    "comments": "Dengue IgM antibodies negative. No serological evidence of acute recent dengue infection.",
    "parameters": [
      {
        "id": "p-dengue-igm-dengue-igm",
        "testId": "t-dengue-igm",
        "parameterName": "Dengue IgM",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-dengue-ns1",
    "type": "TEST",
    "category": "Serology",
    "testName": "Dengue NS1 Antigen",
    "price": 600,
    "active": true,
    "comments": "Dengue NS1 Antigen parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-dengue-ns1-dengue-ns1",
        "testId": "t-dengue-ns1",
        "parameterName": "Dengue NS1",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-dhea-s",
    "type": "TEST",
    "category": "Hormones",
    "testName": "DHEA-Sulphate",
    "price": 1500,
    "active": true,
    "comments": "DHEA-Sulphate is within normal adrenal androgen reference limits.",
    "parameters": [
      {
        "id": "p-dhea-s-dhea-s",
        "testId": "t-dhea-s",
        "parameterName": "DHEA-S",
        "unit": "ug/dL",
        "maleRange": "80-560",
        "femaleRange": "35-430",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-dlc",
    "type": "PROFILE",
    "category": "Hematology",
    "testName": "Differential Leukocyte Count (DLC)",
    "price": 150,
    "active": true,
    "parameters": [
      {
        "id": "p-dlc-neut",
        "testId": "t-dlc",
        "parameterName": "Neutrophils",
        "unit": "%",
        "maleRange": "40 - 75",
        "femaleRange": "40 - 75",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-dlc-lymph",
        "testId": "t-dlc",
        "parameterName": "Lymphocytes",
        "unit": "%",
        "maleRange": "20 - 45",
        "femaleRange": "20 - 45",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-dlc-eos",
        "testId": "t-dlc",
        "parameterName": "Eosinophils",
        "unit": "%",
        "maleRange": "1 - 6",
        "femaleRange": "1 - 6",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-dlc-mono",
        "testId": "t-dlc",
        "parameterName": "Monocytes",
        "unit": "%",
        "maleRange": "2 - 10",
        "femaleRange": "2 - 10",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-dlc-baso",
        "testId": "t-dlc",
        "parameterName": "Basophils",
        "unit": "%",
        "maleRange": "0 - 1",
        "femaleRange": "0 - 1",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true,
        "calculationType": "BALANCE",
        "calculationTarget": "Basophils",
        "calculationSources": [
          "Neutrophils",
          "Lymphocytes",
          "Eosinophils",
          "Monocytes"
        ],
        "calculationFormula": "100-(N+L+E+M)",
        "validationRule": "TOTAL_100",
        "allowManualOverride": true
      }
    ],
    "comments": "Differential Leukocyte Count reveals normal relative distribution of neutrophils, lymphocytes, monocytes, eosinophils, and basophils. No immature cells or toxic granules observed."
  },
  {
    "id": "t-bilirubin-direct",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Direct Bilirubin",
    "price": 100,
    "active": true,
    "comments": "Direct Bilirubin parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-bilirubin-direct-bilirubin-direct",
        "testId": "t-bilirubin-direct",
        "parameterName": "Bilirubin Direct",
        "unit": "mg/dL",
        "maleRange": "0-0.3",
        "femaleRange": "0-0.3",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ebv",
    "type": "TEST",
    "category": "Serology",
    "testName": "EBV Antibody",
    "price": 1200,
    "active": true,
    "comments": "Epstein-Barr Virus (EBV) antibodies are within normal negative limits. No acute infectious mononucleosis.",
    "parameters": [
      {
        "id": "p-ebv-ebv-vca-igm",
        "testId": "t-ebv",
        "parameterName": "EBV VCA IgM",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-egfr",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "eGFR",
    "price": 200,
    "active": true,
    "comments": "Estimated Glomerular Filtration Rate (eGFR) > 90 mL/min/1.73m2 indicates normal or high kidney function (CKD Stage 1 equivalent).",
    "parameters": [
      {
        "id": "p-egfr-egfr",
        "testId": "t-egfr",
        "parameterName": "eGFR",
        "unit": "mL/min/1.73m2",
        "maleRange": ">90",
        "femaleRange": ">90",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-electrolytes",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Electrolytes Profile (Na+, K+, Cl-, HCO3-, Anion Gap)",
    "price": 450,
    "active": true,
    "parameters": [
      {
        "id": "p-na",
        "testId": "t-electrolytes",
        "parameterName": "Serum Sodium (Na+)",
        "unit": "mEq/L",
        "maleRange": "135 - 145",
        "femaleRange": "135 - 145",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-k",
        "testId": "t-electrolytes",
        "parameterName": "Serum Potassium (K+)",
        "unit": "mEq/L",
        "maleRange": "3.5 - 5.1",
        "femaleRange": "3.5 - 5.1",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-cl",
        "testId": "t-electrolytes",
        "parameterName": "Serum Chloride (Cl-)",
        "unit": "mEq/L",
        "maleRange": "96 - 106",
        "femaleRange": "96 - 106",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-hco3",
        "testId": "t-electrolytes",
        "parameterName": "Bicarbonate (HCO3-)",
        "unit": "mEq/L",
        "maleRange": "22 - 29",
        "femaleRange": "22 - 29",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-anion-gap",
        "testId": "t-electrolytes",
        "parameterName": "Serum Anion Gap",
        "unit": "mEq/L",
        "maleRange": "8 - 16",
        "femaleRange": "8 - 16",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-na-k-ratio",
        "testId": "t-electrolytes",
        "parameterName": "Sodium / Potassium Ratio",
        "unit": "",
        "maleRange": "28 - 35",
        "femaleRange": "28 - 35",
        "resultType": "Number",
        "parameterOrder": 6,
        "active": true
      }
    ],
    "comments": "Serum electrolytes and calculated anion gap are within normal physiological limits. Normal acid-base equilibrium and fluid balance."
  },
  {
    "id": "t-esr",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Erythrocyte Sedimentation Rate (ESR Westergren)",
    "price": 100,
    "active": true,
    "parameters": [
      {
        "id": "p-esr-single",
        "testId": "t-esr",
        "parameterName": "ESR (Westergren Method)",
        "unit": "mm/1st hr",
        "maleRange": "0 - 15",
        "femaleRange": "0 - 20",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Erythrocyte Sedimentation Rate (ESR) is within expected clinical reference interval for age and gender."
  },
  {
    "id": "t-estradiol",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Estradiol",
    "price": 800,
    "active": true,
    "comments": "Serum Estradiol (E2) is within normal expected reference values.",
    "parameters": [
      {
        "id": "p-estradiol-estradiol",
        "testId": "t-estradiol",
        "parameterName": "Estradiol",
        "unit": "pg/mL",
        "maleRange": "10-40",
        "femaleRange": "30-400",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-factor-ix",
    "type": "TEST",
    "category": "Coagulation",
    "testName": "Factor IX Assay",
    "price": 3500,
    "active": true,
    "comments": "Factor IX functional activity is within normal limits (50 - 150%). No evidence of hemophilia B (Christmas disease).",
    "parameters": [
      {
        "id": "p-factor-ix-factor-ix",
        "testId": "t-factor-ix",
        "parameterName": "Factor IX",
        "unit": "%",
        "maleRange": "50-150",
        "femaleRange": "50-150",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-factor-viii",
    "type": "TEST",
    "category": "Coagulation",
    "testName": "Factor VIII Assay",
    "price": 3500,
    "active": true,
    "comments": "Factor VIII functional activity is within normal physiological limits (50 - 150%). No evidence of hemophilia A or significant coagulation factor depletion.",
    "parameters": [
      {
        "id": "p-factor-viii-factor-viii",
        "testId": "t-factor-viii",
        "parameterName": "Factor VIII",
        "unit": "%",
        "maleRange": "50-150",
        "femaleRange": "50-150",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ferritin",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Ferritin (Serum Iron Storage)",
    "price": 450,
    "active": true,
    "parameters": [
      {
        "id": "p-ferr-val",
        "testId": "t-ferritin",
        "parameterName": "Serum Ferritin",
        "unit": "ng/mL",
        "maleRange": "22.0 - 322.0",
        "femaleRange": "10.0 - 291.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Serum Ferritin is within normal physiological limits, reflecting adequate total body iron stores."
  },
  {
    "id": "t-fever-profile",
    "type": "PROFILE",
    "category": "Panels",
    "subCategory": "Fever Profile",
    "testName": "Fever Profile",
    "price": 1500,
    "active": true,
    "comments": "Fever Profile: Comprehensive screening for acute febrile illness including CBC, Malaria, Dengue NS1, Typhoid (Widal), and Urinalysis. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-fever-profile-cbc-hemoglobin",
        "testId": "t-fever-profile",
        "parameterName": "CBC (Hemoglobin)",
        "unit": "g/dL",
        "maleRange": "13-17",
        "femaleRange": "12-15",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-fever-profile-tlc",
        "testId": "t-fever-profile",
        "parameterName": "TLC",
        "unit": "cells/cumm",
        "maleRange": "4000-11000",
        "femaleRange": "4000-11000",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-fever-profile-platelet-count",
        "testId": "t-fever-profile",
        "parameterName": "Platelet Count",
        "unit": "lakh/cumm",
        "maleRange": "1.5-4.5",
        "femaleRange": "1.5-4.5",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-fever-profile-widal-test",
        "testId": "t-fever-profile",
        "parameterName": "Widal Test",
        "unit": "titre",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-fever-profile-malaria-antigen",
        "testId": "t-fever-profile",
        "parameterName": "Malaria Antigen",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-fever-profile-dengue-ns1",
        "testId": "t-fever-profile",
        "parameterName": "Dengue NS1",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-fever-profile-crp",
        "testId": "t-fever-profile",
        "parameterName": "CRP",
        "unit": "mg/L",
        "maleRange": "<6",
        "femaleRange": "<6",
        "resultType": "Number",
        "parameterOrder": 7,
        "active": true
      },
      {
        "id": "p-fever-profile-urine-routine",
        "testId": "t-fever-profile",
        "parameterName": "Urine Routine",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 8,
        "active": true
      }
    ]
  },
  {
    "id": "t-fibrinogen",
    "type": "TEST",
    "category": "Coagulation",
    "testName": "Fibrinogen",
    "price": 600,
    "active": true,
    "comments": "Plasma fibrinogen level is within normal functional range (200 - 400 mg/dL). Coagulation substrate adequacy confirmed.",
    "parameters": [
      {
        "id": "p-fibrinogen-fibrinogen",
        "testId": "t-fibrinogen",
        "parameterName": "Fibrinogen",
        "unit": "mg/dL",
        "maleRange": "200-400",
        "femaleRange": "200-400",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-filaria",
    "type": "TEST",
    "category": "Serology",
    "testName": "Filaria Antigen",
    "price": 700,
    "active": true,
    "comments": "Filaria Antigen test is Negative. No circulating Wuchereria bancrofti antigens detected.",
    "parameters": [
      {
        "id": "p-filaria-filaria-ag",
        "testId": "t-filaria",
        "parameterName": "Filaria Ag",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-fnac",
    "type": "TEST",
    "category": "Histopathology",
    "testName": "FNAC",
    "price": 900,
    "active": true,
    "comments": "Fine Needle Aspiration Cytology (FNAC): Smears examined show benign cellular elements with no evidence of atypia or malignancy.",
    "parameters": [
      {
        "id": "p-fnac-cytology-findings",
        "testId": "t-fnac",
        "parameterName": "Cytology Findings",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-folate",
    "type": "TEST",
    "category": "Vitamins & Nutrition",
    "testName": "Folate (Folic Acid / Vitamin B9)",
    "price": 600,
    "active": true,
    "parameters": [
      {
        "id": "p-folate-val",
        "testId": "t-folate",
        "parameterName": "Serum Folate (Vitamin B9)",
        "unit": "ng/mL",
        "maleRange": "3.1 - 20.5",
        "femaleRange": "3.1 - 20.5",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Serum Folate level is within optimal reference range. Adequate dietary folate and normal erythropoiesis support."
  },
  {
    "id": "t-folic-acid",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Folic Acid",
    "price": 900,
    "active": true,
    "comments": "Serum folic acid (folate) is within normal nutritional limits (> 4.0 ng/mL). Normal dietary folate stores.",
    "parameters": [
      {
        "id": "p-folic-acid-folate",
        "testId": "t-folic-acid",
        "parameterName": "Folate",
        "unit": "ng/mL",
        "maleRange": "3-17",
        "femaleRange": "3-17",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-fsh",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Follicle Stimulating Hormone",
    "price": 700,
    "active": true,
    "comments": "Follicle Stimulating Hormone (FSH) is within normal reference limits for patient age and reproductive status.",
    "parameters": [
      {
        "id": "p-fsh-fsh",
        "testId": "t-fsh",
        "parameterName": "FSH",
        "unit": "mIU/mL",
        "maleRange": "1.5-12.4",
        "femaleRange": "1.5-12.4",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-free-psa",
    "type": "TEST",
    "category": "Tumor Markers",
    "testName": "Free PSA",
    "price": 1200,
    "active": true,
    "comments": "Free PSA and Free/Total PSA ratio within benign prostatic range.",
    "parameters": [
      {
        "id": "p-free-psa-free-psa",
        "testId": "t-free-psa",
        "parameterName": "Free PSA",
        "unit": "ng/mL",
        "maleRange": "0-0.93",
        "femaleRange": "-",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ft3",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Free T3",
    "price": 400,
    "active": true,
    "comments": "Free T3 parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-ft3-free-t3",
        "testId": "t-ft3",
        "parameterName": "Free T3",
        "unit": "pg/mL",
        "maleRange": "2.3-4.2",
        "femaleRange": "2.3-4.2",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ft4",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Free T4",
    "price": 400,
    "active": true,
    "comments": "Free T4 parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-ft4-free-t4",
        "testId": "t-ft4",
        "parameterName": "Free T4",
        "unit": "ng/dL",
        "maleRange": "0.8-1.8",
        "femaleRange": "0.8-1.8",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-free-testosterone",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Free Testosterone",
    "price": 1500,
    "active": true,
    "comments": "Bioavailable free testosterone is within normal androgenic reference limits.",
    "parameters": [
      {
        "id": "p-free-testosterone-free-testosterone",
        "testId": "t-free-testosterone",
        "parameterName": "Free Testosterone",
        "unit": "pg/mL",
        "maleRange": "9-30",
        "femaleRange": "0.3-1.9",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-free-thyroid",
    "type": "PROFILE",
    "category": "Endocrinology & Hormones",
    "testName": "Free Thyroid Profile (FT3, FT4, TSH Ultra-Sensitive)",
    "price": 650,
    "active": true,
    "comments": "Free T3, Free T4 and ultra-sensitive TSH are within target biological reference interval.",
    "parameters": [
      {
        "id": "p-ft3",
        "testId": "t-free-thyroid",
        "parameterName": "Free Triiodothyronine (FT3)",
        "unit": "pg/mL",
        "maleRange": "2.3 - 4.2",
        "femaleRange": "2.3 - 4.2",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-ft4",
        "testId": "t-free-thyroid",
        "parameterName": "Free Thyroxine (FT4)",
        "unit": "ng/dL",
        "maleRange": "0.89 - 1.76",
        "femaleRange": "0.89 - 1.76",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-ft-tsh",
        "testId": "t-free-thyroid",
        "parameterName": "TSH (Ultra Sensitive)",
        "unit": "µIU/mL",
        "maleRange": "0.35 - 5.50",
        "femaleRange": "0.35 - 5.50",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      }
    ]
  },
  {
    "id": "t-fungal-cs",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "Fungal Culture",
    "price": 900,
    "active": true,
    "comments": "Fungal Culture: No pathogenic fungal growth after 21 days incubation at 25°C and 37°C.",
    "parameters": [
      {
        "id": "p-fungal-cs-organism-isolated",
        "testId": "t-fungal-cs",
        "parameterName": "Organism Isolated",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-g6pd",
    "type": "TEST",
    "category": "Hematology",
    "testName": "G6PD Screening",
    "price": 600,
    "active": true,
    "comments": "Glucose-6-Phosphate Dehydrogenase (G6PD) screening within normal enzymatic activity limits. No qualitative enzyme deficiency detected.",
    "parameters": [
      {
        "id": "p-g6pd-g6pd",
        "testId": "t-g6pd",
        "parameterName": "G6PD",
        "unit": "",
        "maleRange": "Normal",
        "femaleRange": "Normal",
        "resultType": "Dropdown",
        "resultOptions": [
          "Deficient",
          "Normal"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ggt",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Gamma Glutamyl Transferase (GGT)",
    "price": 250,
    "active": true,
    "parameters": [
      {
        "id": "p-ggt-val",
        "testId": "t-ggt",
        "parameterName": "Gamma GT (GGT)",
        "unit": "U/L",
        "maleRange": "10 - 71",
        "femaleRange": "6 - 42",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Serum Gamma Glutamyl Transferase (GGT) is within normal limits. Sensitive marker for hepatobiliary function and alcohol-induced enzyme induction."
  },
  {
    "id": "t-gtt",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Glucose Tolerance Test (GTT - 3 Samples)",
    "price": 250,
    "active": true,
    "parameters": [
      {
        "id": "p-gtt-f",
        "testId": "t-gtt",
        "parameterName": "Fasting Blood Glucose",
        "unit": "mg/dL",
        "maleRange": "70 - 99",
        "femaleRange": "70 - 99",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-gtt-1",
        "testId": "t-gtt",
        "parameterName": "Blood Glucose (1 Hour after 75g Glucose)",
        "unit": "mg/dL",
        "maleRange": "< 180",
        "femaleRange": "< 180",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-gtt-2",
        "testId": "t-gtt",
        "parameterName": "Blood Glucose (2 Hours after 75g Glucose)",
        "unit": "mg/dL",
        "maleRange": "< 140",
        "femaleRange": "< 140",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      }
    ],
    "comments": "Oral Glucose Tolerance Test (OGTT): Fasting, 1-hour, and 2-hour plasma glucose responses within normal glycemic tolerance range (WHO criteria)."
  },
  {
    "id": "t-gtt-pregnancy",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Glucose Tolerance Test (Pregnancy)",
    "price": 500,
    "active": true,
    "comments": "Glucose Tolerance Test in pregnancy within normal glycemic thresholds. Meets criteria for ruling out Gestational Diabetes Mellitus (GDM).",
    "parameters": [
      {
        "id": "p-gtt-pregnancy-gtt-1hr",
        "testId": "t-gtt-pregnancy",
        "parameterName": "GTT 1hr",
        "unit": "mg/dL",
        "maleRange": "<140",
        "femaleRange": "<140",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-gram-stain",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "Gram Stain",
    "price": 150,
    "active": true,
    "comments": "Gram Stain: Direct smear microscopy reveals no pathogenic microorganisms. Epithelial cells and normal flora observed.",
    "parameters": [
      {
        "id": "p-gram-stain-gram-stain-findings",
        "testId": "t-gram-stain",
        "parameterName": "Gram Stain Findings",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-growth-hormone",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Growth Hormone",
    "price": 1800,
    "active": true,
    "comments": "Basal Human Growth Hormone (hGH) is within normal physiological limits.",
    "parameters": [
      {
        "id": "p-growth-hormone-gh",
        "testId": "t-growth-hormone",
        "parameterName": "GH",
        "unit": "ng/mL",
        "maleRange": "0-5",
        "femaleRange": "0-10",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-hpylori",
    "type": "TEST",
    "category": "Serology",
    "testName": "H. Pylori Antibody",
    "price": 600,
    "active": true,
    "comments": "Helicobacter pylori antibodies are Negative. No serological evidence of current or active gastroduodenal H. pylori colonization.",
    "parameters": [
      {
        "id": "p-hpylori-h-pylori-igg",
        "testId": "t-hpylori",
        "parameterName": "H. Pylori IgG",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-hba1c",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "HbA1c (Glycated Hemoglobin with eAG)",
    "price": 450,
    "active": true,
    "comments": "Estimated average glucose (eAG) correlates with standard 3-month glycemic control guidelines. Values < 5.7% indicate normal non-diabetic glycemic state.",
    "parameters": [
      {
        "id": "p-hba1c",
        "testId": "t-hba1c",
        "parameterName": "HbA1c (Glycated Hemoglobin)",
        "unit": "%",
        "maleRange": "4.0 - 5.6",
        "femaleRange": "4.0 - 5.6",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-eag",
        "testId": "t-hba1c",
        "parameterName": "Estimated Average Glucose (eAG)",
        "unit": "mg/dL",
        "maleRange": "70 - 114",
        "femaleRange": "70 - 114",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      }
    ]
  },
  {
    "id": "t-hdl",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "HDL Cholesterol",
    "price": 200,
    "active": true,
    "comments": "HDL Cholesterol parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-hdl-hdl",
        "testId": "t-hdl",
        "parameterName": "HDL",
        "unit": "mg/dL",
        "maleRange": ">40",
        "femaleRange": ">50",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-hb",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Hemoglobin (Hb only)",
    "price": 80,
    "active": true,
    "parameters": [
      {
        "id": "p-hb-single",
        "testId": "t-hb",
        "parameterName": "Hemoglobin (Hb)",
        "unit": "g/dL",
        "maleRange": "13.0 - 17.0",
        "femaleRange": "12.0 - 15.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Hemoglobin concentration is within physiological reference range for age and gender. Normal red cell oxygen carrying capacity."
  },
  {
    "id": "t-hb-electrophoresis",
    "type": "PROFILE",
    "category": "Hematology",
    "testName": "Hemoglobin Electrophoresis",
    "price": 1500,
    "active": true,
    "comments": "Hemoglobin Electrophoresis shows normal adult hemoglobin pattern (predominant HbA with normal minor HbA2 fraction and normal trace HbF). No abnormal hemoglobin variants (HbS, HbC, HbE) detected.",
    "parameters": [
      {
        "id": "p-hb-electrophoresis-hba",
        "testId": "t-hb-electrophoresis",
        "parameterName": "HbA",
        "unit": "%",
        "maleRange": "95-98",
        "femaleRange": "95-98",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-hb-electrophoresis-hba2",
        "testId": "t-hb-electrophoresis",
        "parameterName": "HbA2",
        "unit": "%",
        "maleRange": "2-3.5",
        "femaleRange": "2-3.5",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-hb-electrophoresis-hbf",
        "testId": "t-hb-electrophoresis",
        "parameterName": "HbF",
        "unit": "%",
        "maleRange": "<2",
        "femaleRange": "<2",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      }
    ]
  },
  {
    "id": "t-hav-igm",
    "type": "TEST",
    "category": "Serology",
    "testName": "Hepatitis A IgM",
    "price": 700,
    "active": true,
    "comments": "Hepatitis A IgM antibodies are Negative. No evidence of acute Hepatitis A viral infection.",
    "parameters": [
      {
        "id": "p-hav-igm-hav-igm",
        "testId": "t-hav-igm",
        "parameterName": "HAV IgM",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-hbsag",
    "type": "TEST",
    "category": "Serology & Immunology",
    "testName": "Hepatitis B Surface Antigen (HBsAg Rapid)",
    "price": 300,
    "active": true,
    "parameters": [
      {
        "id": "p-hbsag-res",
        "testId": "t-hbsag",
        "parameterName": "Hepatitis B Surface Antigen (HBsAg)",
        "unit": "",
        "maleRange": "Non-Reactive",
        "femaleRange": "Non-Reactive",
        "resultType": "Dropdown",
        "resultOptions": [
          "Non-Reactive (Negative)",
          "Reactive (Positive)"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "HBsAg Rapid Immunochromatographic Assay is Non-Reactive. No detectable Hepatitis B Surface Antigen in serum."
  },
  {
    "id": "t-hev-igm",
    "type": "TEST",
    "category": "Serology",
    "testName": "Hepatitis E IgM",
    "price": 700,
    "active": true,
    "comments": "Hepatitis E IgM antibodies are Negative. No evidence of acute enterically-transmitted Hepatitis E infection.",
    "parameters": [
      {
        "id": "p-hev-igm-hev-igm",
        "testId": "t-hev-igm",
        "parameterName": "HEV IgM",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-hscrp",
    "type": "TEST",
    "category": "Cardiac Markers",
    "testName": "High Sensitivity CRP (hs-CRP Cardiovascular)",
    "price": 550,
    "active": true,
    "parameters": [
      {
        "id": "p-hscrp-val",
        "testId": "t-hscrp",
        "parameterName": "hs-CRP (Cardiovascular Risk)",
        "unit": "mg/L",
        "maleRange": "< 1.0 (Low Risk)",
        "femaleRange": "< 1.0 (Low Risk)",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "hs-CRP level is within low cardiovascular risk category (< 1.0 mg/L). Reflects baseline vascular inflammation and cardiac risk stratification."
  },
  {
    "id": "t-hvs-cs",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "High Vaginal Swab Culture",
    "price": 550,
    "active": true,
    "comments": "High Vaginal Swab Culture: Normal vaginal lactobacilli flora identified. No pathogenic fungal or bacterial overgrowth.",
    "parameters": [
      {
        "id": "p-hvs-cs-organism-isolated",
        "testId": "t-hvs-cs",
        "parameterName": "Organism Isolated",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-hiv",
    "type": "TEST",
    "category": "Serology & Immunology",
    "testName": "HIV 1 & 2 Rapid Antibody Screening",
    "price": 300,
    "active": true,
    "parameters": [
      {
        "id": "p-hiv-res",
        "testId": "t-hiv",
        "parameterName": "HIV 1 & 2 Antibodies",
        "unit": "",
        "maleRange": "Non-Reactive",
        "femaleRange": "Non-Reactive",
        "resultType": "Dropdown",
        "resultOptions": [
          "Non-Reactive (Negative)",
          "Reactive (Positive)"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "HIV 1 & 2 Antibodies Rapid Screening is Non-Reactive. No antibodies to Human Immunodeficiency Virus types 1 or 2 detected."
  },
  {
    "id": "t-homocysteine",
    "type": "TEST",
    "category": "Cardiac Markers",
    "testName": "Homocysteine",
    "price": 1800,
    "active": true,
    "comments": "Plasma homocysteine is within normal limits (< 15 umol/L). Desirable cardiovascular and thrombotic risk profile.",
    "parameters": [
      {
        "id": "p-homocysteine-homocysteine",
        "testId": "t-homocysteine",
        "parameterName": "Homocysteine",
        "unit": "umol/L",
        "maleRange": "5-15",
        "femaleRange": "5-15",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ige-total",
    "type": "TEST",
    "category": "Immunology",
    "testName": "IgE Total",
    "price": 900,
    "active": true,
    "comments": "Total Serum IgE is within age-appropriate reference interval. Normal circulating atopic immunoglobulin levels.",
    "parameters": [
      {
        "id": "p-ige-total-ige",
        "testId": "t-ige-total",
        "parameterName": "IgE",
        "unit": "IU/mL",
        "maleRange": "0-100",
        "femaleRange": "0-100",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-iga",
    "type": "TEST",
    "category": "Immunology",
    "testName": "Immunoglobulin A",
    "price": 1200,
    "active": true,
    "comments": "Immunoglobulin A (IgA) is within normal limits (70 - 400 mg/dL). Normal mucosal humoral immunity.",
    "parameters": [
      {
        "id": "p-iga-iga",
        "testId": "t-iga",
        "parameterName": "IgA",
        "unit": "mg/dL",
        "maleRange": "70-400",
        "femaleRange": "70-400",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ige",
    "type": "TEST",
    "category": "Serology & Immunology",
    "testName": "Immunoglobulin E (Total IgE Allergy)",
    "price": 800,
    "active": true,
    "parameters": [
      {
        "id": "p-ige-val",
        "testId": "t-ige",
        "parameterName": "Total IgE Antibodies",
        "unit": "IU/mL",
        "maleRange": "< 100",
        "femaleRange": "< 100",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Total Serum IgE is within age-appropriate reference interval. Normal circulating atopic immunoglobulin levels."
  },
  {
    "id": "t-igg",
    "type": "TEST",
    "category": "Immunology",
    "testName": "Immunoglobulin G",
    "price": 1200,
    "active": true,
    "comments": "Immunoglobulin G (IgG) is within normal physiological range (700 - 1600 mg/dL). Normal humoral immunity.",
    "parameters": [
      {
        "id": "p-igg-igg",
        "testId": "t-igg",
        "parameterName": "IgG",
        "unit": "mg/dL",
        "maleRange": "700-1600",
        "femaleRange": "700-1600",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-igm",
    "type": "TEST",
    "category": "Immunology",
    "testName": "Immunoglobulin M",
    "price": 1200,
    "active": true,
    "comments": "Immunoglobulin M (IgM) is within normal reference limits (40 - 230 mg/dL). Normal primary antibody response.",
    "parameters": [
      {
        "id": "p-igm-igm",
        "testId": "t-igm",
        "parameterName": "IgM",
        "unit": "mg/dL",
        "maleRange": "40-230",
        "femaleRange": "40-230",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-insulin-fasting",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Insulin Fasting",
    "price": 900,
    "active": true,
    "comments": "Fasting serum insulin level is within normal reference limits. Normal pancreatic beta-cell basal secretory response observed.",
    "parameters": [
      {
        "id": "p-insulin-fasting-insulin-fasting",
        "testId": "t-insulin-fasting",
        "parameterName": "Insulin Fasting",
        "unit": "uIU/mL",
        "maleRange": "2.6-24.9",
        "femaleRange": "2.6-24.9",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ionized-calcium",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Ionized Calcium",
    "price": 500,
    "active": true,
    "comments": "Ionized (free bioactive) calcium is within optimal physiological limits (1.15 - 1.33 mmol/L).",
    "parameters": [
      {
        "id": "p-ionized-calcium-ionized-calcium",
        "testId": "t-ionized-calcium",
        "parameterName": "Ionized Calcium",
        "unit": "mmol/L",
        "maleRange": "1.15-1.35",
        "femaleRange": "1.15-1.35",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-iron-profile",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Iron Deficiency Profile (Iron, UIBC, TIBC, Saturation %)",
    "price": 1150,
    "active": true,
    "parameters": [
      {
        "id": "p-iron",
        "testId": "t-iron-profile",
        "parameterName": "Serum Iron",
        "unit": "µg/dL",
        "maleRange": "65 - 175",
        "femaleRange": "50 - 170",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-tibc",
        "testId": "t-iron-profile",
        "parameterName": "Total Iron Binding Capacity (TIBC)",
        "unit": "µg/dL",
        "maleRange": "250 - 450",
        "femaleRange": "250 - 450",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-uibc",
        "testId": "t-iron-profile",
        "parameterName": "Unsaturated Iron Binding Capacity (UIBC)",
        "unit": "µg/dL",
        "maleRange": "150 - 375",
        "femaleRange": "150 - 375",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-transferrin-sat",
        "testId": "t-iron-profile",
        "parameterName": "Transferrin Saturation",
        "unit": "%",
        "maleRange": "20.0 - 50.0",
        "femaleRange": "15.0 - 50.0",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-iron-ferr",
        "testId": "t-iron-profile",
        "parameterName": "Serum Ferritin",
        "unit": "ng/mL",
        "maleRange": "22.0 - 322.0",
        "femaleRange": "10.0 - 291.0",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      }
    ],
    "comments": "Serum Iron, TIBC, UIBC, and Transferrin Saturation percentage are within normal physiological reference intervals. Adequate iron metabolism."
  },
  {
    "id": "t-kft",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Kidney Function Test (KFT / RFT with Electrolytes)",
    "price": 700,
    "active": true,
    "comments": "Creatinine is a nitrogenous waste product formed in muscle from creatine phosphate. Endogenous production of creatinine is proportional to muscle mass and body weight.\nCauses of Increased Serum Creatinine Level:\n1. Pre-renal, renal, and post-renal azotemia\n2. Large amount of dietary meat\n3. Active acromegaly and gigantism\nCauses of Decreased Serum Creatinine Level:\n1. Pregnancy\n2. Increasing age (reduction in muscle mass)\nGFR is measured to: (i) detect suspected incipient kidney disease (i.e. early detection), (ii) monitor the course of established kidney disease, (iii) plan renal replacement therapy in advanced renal disease, and (iv) adjust the dosage of certain drugs which are nephrotoxic.\nBUN/creatinine ratio is to discriminate pre-renal and post-renal azotemia from renal azotemia.",
    "parameters": [
      {
        "id": "p-kft-urea",
        "testId": "t-kft",
        "parameterName": "Blood Urea",
        "unit": "mg/dL",
        "maleRange": "15 - 45",
        "femaleRange": "15 - 45",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-kft-creat",
        "testId": "t-kft",
        "parameterName": "Serum Creatinine",
        "unit": "mg/dL",
        "maleRange": "0.7 - 1.3",
        "femaleRange": "0.6 - 1.1",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-kft-uric",
        "testId": "t-kft",
        "parameterName": "Serum Uric Acid",
        "unit": "mg/dL",
        "maleRange": "3.5 - 7.2",
        "femaleRange": "2.6 - 6.0",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-kft-bun",
        "testId": "t-kft",
        "parameterName": "Blood Urea Nitrogen (BUN)",
        "unit": "mg/dL",
        "maleRange": "7 - 20",
        "femaleRange": "7 - 20",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-kft-uc-ratio",
        "testId": "t-kft",
        "parameterName": "Urea / Creatinine Ratio",
        "unit": "",
        "maleRange": "10.0 - 20.0",
        "femaleRange": "10.0 - 20.0",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-kft-bun-creat",
        "testId": "t-kft",
        "parameterName": "BUN / Creatinine Ratio",
        "unit": "",
        "maleRange": "10.0 - 20.0",
        "femaleRange": "10.0 - 20.0",
        "resultType": "Number",
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-kft-na",
        "testId": "t-kft",
        "parameterName": "Serum Sodium (Na+)",
        "unit": "mEq/L",
        "maleRange": "135 - 145",
        "femaleRange": "135 - 145",
        "resultType": "Number",
        "parameterOrder": 7,
        "active": true
      },
      {
        "id": "p-kft-k",
        "testId": "t-kft",
        "parameterName": "Serum Potassium (K+)",
        "unit": "mEq/L",
        "maleRange": "3.5 - 5.1",
        "femaleRange": "3.5 - 5.1",
        "resultType": "Number",
        "parameterOrder": 8,
        "active": true
      },
      {
        "id": "p-kft-chloride",
        "testId": "t-kft",
        "parameterName": "Chloride",
        "unit": "mmol/L",
        "maleRange": "98-107",
        "femaleRange": "98-107",
        "resultType": "Number",
        "parameterOrder": 9,
        "active": true
      },
      {
        "id": "p-kft-calcium",
        "testId": "t-kft",
        "parameterName": "Calcium",
        "unit": "mg/dL",
        "maleRange": "8.5-10.5",
        "femaleRange": "8.5-10.5",
        "resultType": "Number",
        "parameterOrder": 10,
        "active": true
      }
    ],
    "subCategory": "KFT"
  },
  {
    "id": "t-koh",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "KOH Mount (Fungal)",
    "price": 250,
    "active": true,
    "comments": "KOH Mount: Direct microscopy reveals no fungal hyphae, pseudohyphae, or budding yeast cells.",
    "parameters": [
      {
        "id": "p-koh-koh-findings",
        "testId": "t-koh",
        "parameterName": "KOH Findings",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ldh",
    "type": "TEST",
    "category": "Cardiac Markers",
    "testName": "LDH",
    "price": 300,
    "active": true,
    "comments": "Serum Lactate Dehydrogenase (LDH) is within normal range. No widespread cellular breakdown or hemolysis indicated.",
    "parameters": [
      {
        "id": "p-ldh-ldh",
        "testId": "t-ldh",
        "parameterName": "LDH",
        "unit": "U/L",
        "maleRange": "140-280",
        "femaleRange": "140-280",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ldl",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "LDL Cholesterol",
    "price": 200,
    "active": true,
    "comments": "LDL Cholesterol parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-ldl-ldl",
        "testId": "t-ldl",
        "parameterName": "LDL",
        "unit": "mg/dL",
        "maleRange": "<100",
        "femaleRange": "<100",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-leptospira",
    "type": "TEST",
    "category": "Serology",
    "testName": "Leptospira IgM",
    "price": 900,
    "active": true,
    "comments": "Leptospira IgM antibody is Negative. No serological evidence of acute Leptospirosis.",
    "parameters": [
      {
        "id": "p-leptospira-leptospira-igm",
        "testId": "t-leptospira",
        "parameterName": "Leptospira IgM",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-lipase",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Lipase (Serum Pancreatic Enzyme)",
    "price": 400,
    "active": true,
    "parameters": [
      {
        "id": "p-lipase-single",
        "testId": "t-lipase",
        "parameterName": "Serum Lipase",
        "unit": "U/L",
        "maleRange": "13 - 60",
        "femaleRange": "13 - 60",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Serum Lipase is within normal reference range. Highly specific marker for assessing acute pancreatic injury."
  },
  {
    "id": "t-lipid",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Lipid Profile (Complete Heart & Cholesterol Panel)",
    "price": 800,
    "active": true,
    "comments": "(i) High LDL & Total Cholesterol: Increased risk of atherosclerotic cardiovascular disease\n(ii) Low HDL: Increased cardiovascular risk\n(iii) High Triglycerides: Associated with metabolic syndrome and pancreatitis risk\n(iv) For non-fasting samples, the biological reference interval remains the same for all parameters, except for triglyceride as cholesterol (HDL, LDL, total), which changes only by a small amount in the non-fasting state; the recommended desired value for triglycerides is <175 mg/dl. In the non-fasting state, individuals with a non-fasting triglyceride level >200 mg/dl, are recommended to perform a follow-up fasting lipid panel in 2 to 4 weeks.\nAs per the consensus of the Lipid Association of India, Non-HDL cholesterol and LDL cholesterol can be used as targets to monitor the effectiveness of lipid-lowering therapy.",
    "parameters": [
      {
        "id": "p-chol",
        "testId": "t-lipid",
        "parameterName": "Total Cholesterol",
        "unit": "mg/dL",
        "maleRange": "< 200",
        "femaleRange": "< 200",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-trig",
        "testId": "t-lipid",
        "parameterName": "Serum Triglycerides",
        "unit": "mg/dL",
        "maleRange": "< 150",
        "femaleRange": "< 150",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-hdl",
        "testId": "t-lipid",
        "parameterName": "HDL Cholesterol (Good)",
        "unit": "mg/dL",
        "maleRange": "> 40",
        "femaleRange": "> 50",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-ldl",
        "testId": "t-lipid",
        "parameterName": "LDL Cholesterol (Bad)",
        "unit": "mg/dL",
        "maleRange": "< 100",
        "femaleRange": "< 100",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-vldl",
        "testId": "t-lipid",
        "parameterName": "VLDL Cholesterol",
        "unit": "mg/dL",
        "maleRange": "5 - 30",
        "femaleRange": "5 - 30",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-non-hdl",
        "testId": "t-lipid",
        "parameterName": "Non-HDL Cholesterol",
        "unit": "mg/dL",
        "maleRange": "< 130",
        "femaleRange": "< 130",
        "resultType": "Number",
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-tc-hdl",
        "testId": "t-lipid",
        "parameterName": "Total Cholesterol / HDL Ratio",
        "unit": "",
        "maleRange": "< 4.5",
        "femaleRange": "< 4.0",
        "resultType": "Number",
        "parameterOrder": 7,
        "active": true
      },
      {
        "id": "p-ldl-hdl",
        "testId": "t-lipid",
        "parameterName": "LDL / HDL Ratio",
        "unit": "",
        "maleRange": "< 3.0",
        "femaleRange": "< 3.0",
        "resultType": "Number",
        "parameterOrder": 8,
        "active": true
      },
      {
        "id": "p-lipid-total-chol-hdl-ratio",
        "testId": "t-lipid",
        "parameterName": "Total Chol/HDL Ratio",
        "unit": "",
        "maleRange": "<5",
        "femaleRange": "<5",
        "resultType": "Number",
        "parameterOrder": 9,
        "active": true
      }
    ],
    "subCategory": "Lipid Profile"
  },
  {
    "id": "t-lpa",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Lipoprotein (a)",
    "price": 1500,
    "active": true,
    "comments": "Lipoprotein(a) concentration is within low cardiovascular risk threshold (< 30 mg/dL).",
    "parameters": [
      {
        "id": "p-lpa-lp-a",
        "testId": "t-lpa",
        "parameterName": "Lp(a)",
        "unit": "mg/dL",
        "maleRange": "<30",
        "femaleRange": "<30",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-lft",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Liver Function Test (LFT)",
    "price": 700,
    "active": true,
    "comments": "LFT Interpretation: Liver Function Blood Test gives an insight into your liver health and helps identify problems like hepatitis, cirrhosis, and fatty liver disease, which may cause similar symptoms but require different treatments to recover.\nTest Significance: Besides diagnosing liver problems, LFT's also monitor overall liver functioning. Monitoring helps people with liver disease or taking medication, as it helps screen whether the treatment works fine or requires adjustments. Moreover, Liver Function Tests help determine if someone is at risk of developing liver diseases. Apart from assessing your chances, this test also checks the severity of the liver damage to help the doctor plan and prescribe appropriate treatment.\nIncreased in: Acute or chronic hepatitis, cirrhosis, biliary tract obstruction, toxic hepatitis, neonatal jaundice (neonatal hyperbilirubinemia), congenital liver enzyme abnormalities (Dubin-Johnson, Rotor, Gilbert, Crigler-Najjar syndromes), fasting, hemolytic disorders. Hepatotoxic drugs.",
    "parameters": [
      {
        "id": "p-lft-bil-tot",
        "testId": "t-lft",
        "parameterName": "Bilirubin Total",
        "unit": "mg/dL",
        "maleRange": "0.2 - 1.2",
        "femaleRange": "0.2 - 1.2",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-lft-bil-dir",
        "testId": "t-lft",
        "parameterName": "Bilirubin Direct",
        "unit": "mg/dL",
        "maleRange": "0.0 - 0.3",
        "femaleRange": "0.0 - 0.3",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-lft-bil-ind",
        "testId": "t-lft",
        "parameterName": "Bilirubin Indirect",
        "unit": "mg/dL",
        "maleRange": "0.1 - 0.8",
        "femaleRange": "0.1 - 0.8",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-lft-sgot",
        "testId": "t-lft",
        "parameterName": "SGOT / AST",
        "unit": "U/L",
        "maleRange": "10 - 40",
        "femaleRange": "10 - 35",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-lft-sgpt",
        "testId": "t-lft",
        "parameterName": "SGPT / ALT",
        "unit": "U/L",
        "maleRange": "10 - 45",
        "femaleRange": "10 - 35",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-lft-deritis",
        "testId": "t-lft",
        "parameterName": "SGOT / SGPT Ratio (De Ritis)",
        "unit": "",
        "maleRange": "0.8 - 1.3",
        "femaleRange": "0.8 - 1.3",
        "resultType": "Number",
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-lft-alp",
        "testId": "t-lft",
        "parameterName": "Alkaline Phosphatase (ALP)",
        "unit": "U/L",
        "maleRange": "30 - 120",
        "femaleRange": "30 - 120",
        "resultType": "Number",
        "parameterOrder": 7,
        "active": true
      },
      {
        "id": "p-lft-ggt",
        "testId": "t-lft",
        "parameterName": "Gamma GT (GGT)",
        "unit": "U/L",
        "maleRange": "10 - 71",
        "femaleRange": "6 - 42",
        "resultType": "Number",
        "parameterOrder": 8,
        "active": true
      },
      {
        "id": "p-lft-prot",
        "testId": "t-lft",
        "parameterName": "Total Protein",
        "unit": "g/dL",
        "maleRange": "6.0 - 8.3",
        "femaleRange": "6.0 - 8.3",
        "resultType": "Number",
        "parameterOrder": 9,
        "active": true
      },
      {
        "id": "p-lft-alb",
        "testId": "t-lft",
        "parameterName": "Serum Albumin",
        "unit": "g/dL",
        "maleRange": "3.5 - 5.0",
        "femaleRange": "3.5 - 5.0",
        "resultType": "Number",
        "parameterOrder": 10,
        "active": true
      },
      {
        "id": "p-lft-glob",
        "testId": "t-lft",
        "parameterName": "Serum Globulin",
        "unit": "g/dL",
        "maleRange": "2.0 - 3.5",
        "femaleRange": "2.0 - 3.5",
        "resultType": "Number",
        "parameterOrder": 11,
        "active": true
      },
      {
        "id": "p-lft-ag",
        "testId": "t-lft",
        "parameterName": "Albumin / Globulin (A/G) Ratio",
        "unit": "",
        "maleRange": "1.2 - 2.2",
        "femaleRange": "1.2 - 2.2",
        "resultType": "Number",
        "parameterOrder": 12,
        "active": true
      },
      {
        "id": "p-lft-ast-sgot",
        "testId": "t-lft",
        "parameterName": "AST (SGOT)",
        "unit": "U/L",
        "maleRange": "5-40",
        "femaleRange": "5-40",
        "resultType": "Number",
        "parameterOrder": 13,
        "active": false
      },
      {
        "id": "p-lft-alt-sgpt",
        "testId": "t-lft",
        "parameterName": "ALT (SGPT)",
        "unit": "U/L",
        "maleRange": "5-41",
        "femaleRange": "5-41",
        "resultType": "Number",
        "parameterOrder": 14,
        "active": false
      },
      {
        "id": "p-lft-a-g-ratio",
        "testId": "t-lft",
        "parameterName": "A/G Ratio",
        "unit": "",
        "maleRange": "1.0-2.2",
        "femaleRange": "1.0-2.2",
        "resultType": "Number",
        "parameterOrder": 15,
        "active": true
      }
    ],
    "subCategory": "LFT"
  },
  {
    "id": "t-lh",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Luteinizing Hormone",
    "price": 700,
    "active": true,
    "comments": "Luteinizing Hormone (LH) is within normal reference range with balanced LH:FSH ratio.",
    "parameters": [
      {
        "id": "p-lh-lh",
        "testId": "t-lh",
        "parameterName": "LH",
        "unit": "mIU/mL",
        "maleRange": "1.7-8.6",
        "femaleRange": "1.7-8.6",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-malaria",
    "type": "PROFILE",
    "category": "Microbiology & Parasitology",
    "testName": "Malaria Antigen Rapid (Pv / Pf) & Smear Examination",
    "price": 250,
    "active": true,
    "parameters": [
      {
        "id": "p-mp-smear",
        "testId": "t-malaria",
        "parameterName": "Peripheral Smear for Malarial Parasite",
        "unit": "",
        "maleRange": "Negative / Not Seen",
        "femaleRange": "Negative / Not Seen",
        "resultType": "Dropdown",
        "resultOptions": [
          "Negative / Not Seen",
          "P. vivax trophozoites seen",
          "P. falciparum ring forms seen",
          "Mixed infection seen"
        ],
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-mal-pv",
        "testId": "t-malaria",
        "parameterName": "P. vivax Antigen (Rapid Card)",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Positive/Negative",
        "resultOptions": [
          "Negative",
          "Positive"
        ],
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-mal-pf",
        "testId": "t-malaria",
        "parameterName": "P. falciparum Antigen (Rapid Card)",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Positive/Negative",
        "resultOptions": [
          "Negative",
          "Positive"
        ],
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-malaria-mp-smear",
        "testId": "t-malaria",
        "parameterName": "MP Smear",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive for P.vivax",
          "Positive for P.falciparum",
          "Negative"
        ],
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-malaria-malaria-ag-pf-pv",
        "testId": "t-malaria",
        "parameterName": "Malaria Ag (PF/PV)",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 5,
        "active": true
      }
    ],
    "comments": "Malaria Antigen Rapid (Pv / Pf) is Negative. Peripheral blood smear examination shows no malarial parasites (Plasmodium vivax or P. falciparum) in thick and thin smears."
  },
  {
    "id": "t-master-health",
    "type": "PROFILE",
    "category": "Panels",
    "subCategory": "Master Health Checkup",
    "testName": "Master Health Checkup",
    "price": 3500,
    "active": true,
    "comments": "Master Health Checkup Panel: Comprehensive multi-organ screening evaluating hematological, metabolic, cardiac, hepatic, renal, and endocrine health.",
    "parameters": [
      {
        "id": "p-master-health-cbc",
        "testId": "t-master-health",
        "parameterName": "CBC",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-master-health-blood-glucose-fasting",
        "testId": "t-master-health",
        "parameterName": "Blood Glucose Fasting",
        "unit": "mg/dL",
        "maleRange": "70-100",
        "femaleRange": "70-100",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-master-health-hba1c",
        "testId": "t-master-health",
        "parameterName": "HbA1c",
        "unit": "%",
        "maleRange": "4-5.6",
        "femaleRange": "4-5.6",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-master-health-lipid-profile",
        "testId": "t-master-health",
        "parameterName": "Lipid Profile",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-master-health-lft",
        "testId": "t-master-health",
        "parameterName": "LFT",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-master-health-kft",
        "testId": "t-master-health",
        "parameterName": "KFT",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-master-health-thyroid-profile",
        "testId": "t-master-health",
        "parameterName": "Thyroid Profile",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 7,
        "active": true
      },
      {
        "id": "p-master-health-urine-routine",
        "testId": "t-master-health",
        "parameterName": "Urine Routine",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 8,
        "active": true
      },
      {
        "id": "p-master-health-vitamin-d",
        "testId": "t-master-health",
        "parameterName": "Vitamin D",
        "unit": "ng/mL",
        "maleRange": "30-100",
        "femaleRange": "30-100",
        "resultType": "Number",
        "parameterOrder": 9,
        "active": true
      },
      {
        "id": "p-master-health-vitamin-b12",
        "testId": "t-master-health",
        "parameterName": "Vitamin B12",
        "unit": "pg/mL",
        "maleRange": "200-900",
        "femaleRange": "200-900",
        "resultType": "Number",
        "parameterOrder": 10,
        "active": true
      },
      {
        "id": "p-master-health-ecg",
        "testId": "t-master-health",
        "parameterName": "ECG",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 11,
        "active": true
      },
      {
        "id": "p-master-health-chest-x-ray",
        "testId": "t-master-health",
        "parameterName": "Chest X-Ray",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 12,
        "active": true
      }
    ]
  },
  {
    "id": "t-microalbumin",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Microalbumin Urine & UACR Ratio",
    "price": 450,
    "active": true,
    "parameters": [
      {
        "id": "p-microalb-val",
        "testId": "t-microalbumin",
        "parameterName": "Urine Microalbumin",
        "unit": "mg/L",
        "maleRange": "< 20.0",
        "femaleRange": "< 20.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-urine-creat",
        "testId": "t-microalbumin",
        "parameterName": "Urine Creatinine",
        "unit": "mg/dL",
        "maleRange": "40 - 278",
        "femaleRange": "29 - 226",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-uacr",
        "testId": "t-microalbumin",
        "parameterName": "Albumin / Creatinine Ratio (UACR)",
        "unit": "mg/g",
        "maleRange": "< 30.0 (Normal)",
        "femaleRange": "< 30.0 (Normal)",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      }
    ],
    "comments": "Urinary Albumin excretion and Albumin-to-Creatinine Ratio (UACR) are within normal normoalbuminuric range (< 30 mg/g). Intact glomerular filtration barrier."
  },
  {
    "id": "t-myoglobin",
    "type": "TEST",
    "category": "Cardiac Markers",
    "testName": "Myoglobin",
    "price": 1200,
    "active": true,
    "comments": "Serum myoglobin is within normal reference limits. No acute muscular necrosis detected.",
    "parameters": [
      {
        "id": "p-myoglobin-myoglobin",
        "testId": "t-myoglobin",
        "parameterName": "Myoglobin",
        "unit": "ng/mL",
        "maleRange": "28-72",
        "femaleRange": "25-58",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-nt-probnp",
    "type": "TEST",
    "category": "Cardiac Markers",
    "testName": "NT-proBNP",
    "price": 2500,
    "active": true,
    "comments": "NT-proBNP level is within normal limits (< 125 pg/mL for age < 75). Effectively assists in ruling out acute congestive heart failure (CHF).",
    "parameters": [
      {
        "id": "p-nt-probnp-nt-probnp",
        "testId": "t-nt-probnp",
        "parameterName": "NT-proBNP",
        "unit": "pg/mL",
        "maleRange": "<125",
        "femaleRange": "<125",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ogtt",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Oral Glucose Tolerance Test",
    "price": 400,
    "active": true,
    "comments": "Oral Glucose Tolerance Test (OGTT) values are within normal limits. Normal fasting and 2-hour post 75g glucose tolerance demonstrated; no impaired glucose tolerance or diabetes.",
    "parameters": [
      {
        "id": "p-ogtt-ogtt-fasting",
        "testId": "t-ogtt",
        "parameterName": "OGTT Fasting",
        "unit": "mg/dL",
        "maleRange": "70-100",
        "femaleRange": "70-100",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-ogtt-ogtt-2hr",
        "testId": "t-ogtt",
        "parameterName": "OGTT 2hr",
        "unit": "mg/dL",
        "maleRange": "<140",
        "femaleRange": "<140",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      }
    ]
  },
  {
    "id": "t-p-anca",
    "type": "TEST",
    "category": "Immunology",
    "testName": "P-ANCA",
    "price": 2000,
    "active": true,
    "comments": "p-ANCA (MPO) antibody is Negative. No serological evidence of microscopic polyangiitis.",
    "parameters": [
      {
        "id": "p-p-anca-p-anca",
        "testId": "t-p-anca",
        "parameterName": "P-ANCA",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-pcv",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Packed Cell Volume (PCV / Hematocrit)",
    "price": 100,
    "active": true,
    "parameters": [
      {
        "id": "p-pcv-single",
        "testId": "t-pcv",
        "parameterName": "Packed Cell Volume (PCV)",
        "unit": "%",
        "maleRange": "40.0 - 50.0",
        "femaleRange": "36.0 - 46.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Packed Cell Volume (Hematocrit) is within physiological limits for age and gender. Normal proportion of red blood cells in circulating blood volume."
  },
  {
    "id": "t-pap-smear",
    "type": "TEST",
    "category": "Histopathology",
    "testName": "Pap Smear",
    "price": 700,
    "active": true,
    "comments": "Cervical Cytology (Pap Smear): Negative for Intraepithelial Lesion or Malignancy (NILM). Endocervical component present, representing adequate specimen sampling.",
    "parameters": [
      {
        "id": "p-pap-smear-cytology-report",
        "testId": "t-pap-smear",
        "parameterName": "Cytology Report",
        "unit": "",
        "maleRange": "Negative for intraepithelial lesion",
        "femaleRange": "Negative for intraepithelial lesion",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-pth",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Parathyroid Hormone",
    "price": 1500,
    "active": true,
    "comments": "Intact Parathyroid Hormone (iPTH) is within normal limits (15 - 65 pg/mL) alongside normocalcemia.",
    "parameters": [
      {
        "id": "p-pth-pth",
        "testId": "t-pth",
        "parameterName": "PTH",
        "unit": "pg/mL",
        "maleRange": "15-65",
        "femaleRange": "15-65",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-pcos-profile",
    "type": "PROFILE",
    "category": "Panels",
    "subCategory": "PCOS Profile",
    "testName": "PCOS Profile",
    "price": 2500,
    "active": true,
    "comments": "PCOS / Polycystic Ovary Syndrome Profile: Evaluates LH, FSH, LH:FSH ratio, Total Testosterone, Prolactin, Fasting Insulin, and TSH.",
    "parameters": [
      {
        "id": "p-pcos-profile-fsh",
        "testId": "t-pcos-profile",
        "parameterName": "FSH",
        "unit": "mIU/mL",
        "maleRange": "1.5-12.4",
        "femaleRange": "1.5-12.4",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-pcos-profile-lh",
        "testId": "t-pcos-profile",
        "parameterName": "LH",
        "unit": "mIU/mL",
        "maleRange": "1.7-8.6",
        "femaleRange": "1.7-8.6",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-pcos-profile-prolactin",
        "testId": "t-pcos-profile",
        "parameterName": "Prolactin",
        "unit": "ng/mL",
        "maleRange": "4-15.2",
        "femaleRange": "4.8-23.3",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-pcos-profile-tsh",
        "testId": "t-pcos-profile",
        "parameterName": "TSH",
        "unit": "uIU/mL",
        "maleRange": "0.4-4.0",
        "femaleRange": "0.4-4.0",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-pcos-profile-testosterone-total",
        "testId": "t-pcos-profile",
        "parameterName": "Testosterone Total",
        "unit": "ng/dL",
        "maleRange": "280-1100",
        "femaleRange": "15-70",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-pcos-profile-dhea-s",
        "testId": "t-pcos-profile",
        "parameterName": "DHEA-S",
        "unit": "ug/dL",
        "maleRange": "80-560",
        "femaleRange": "35-430",
        "resultType": "Number",
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-pcos-profile-fasting-insulin",
        "testId": "t-pcos-profile",
        "parameterName": "Fasting Insulin",
        "unit": "uIU/mL",
        "maleRange": "2.6-24.9",
        "femaleRange": "2.6-24.9",
        "resultType": "Number",
        "parameterOrder": 7,
        "active": true
      },
      {
        "id": "p-pcos-profile-amh",
        "testId": "t-pcos-profile",
        "parameterName": "AMH",
        "unit": "ng/mL",
        "maleRange": "1.0-4.5",
        "femaleRange": "1.0-4.5",
        "resultType": "Number",
        "parameterOrder": 8,
        "active": true
      }
    ]
  },
  {
    "id": "t-pbs",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Peripheral Blood Smear",
    "price": 250,
    "active": true,
    "comments": "Peripheral blood smear examination reveals normal red cell morphology (normocytic, normochromic). White blood cells show normal distribution and mature morphology. Platelets appear adequate with normal morphology and no clumping.",
    "parameters": [
      {
        "id": "p-pbs-pbs-findings",
        "testId": "t-pbs",
        "parameterName": "PBS Findings",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-platelet",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Platelet Count",
    "price": 120,
    "active": true,
    "parameters": [
      {
        "id": "p-plt-single",
        "testId": "t-platelet",
        "parameterName": "Platelet Count",
        "unit": "lakh/cumm",
        "maleRange": "1.5 - 4.5",
        "femaleRange": "1.5 - 4.5",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Platelet count is within normal biological reference range (1.50 - 4.50 Lakhs/cumm). Adequate thrombocyte production for normal primary hemostasis."
  },
  {
    "id": "t-pleural",
    "type": "TEST",
    "category": "Clinical Pathology",
    "testName": "Pleural Fluid Analysis",
    "price": 1000,
    "active": true,
    "comments": "Pleural Fluid Analysis: Transudative vs exudative parameters evaluated. Fluid appears non-inflammatory.",
    "parameters": [
      {
        "id": "p-pleural-appearance",
        "testId": "t-pleural",
        "parameterName": "Appearance",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-potassium",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Potassium (Serum K+)",
    "price": 150,
    "active": true,
    "parameters": [
      {
        "id": "p-k-single",
        "testId": "t-potassium",
        "parameterName": "Serum Potassium (K+)",
        "unit": "mEq/L",
        "maleRange": "3.5 - 5.1",
        "femaleRange": "3.5 - 5.1",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Serum Potassium is within optimal physiological limits (3.5 - 5.1 mmol/L). Normal cardiac rhythm and neuromuscular excitability balance."
  },
  {
    "id": "t-progesterone",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Progesterone",
    "price": 800,
    "active": true,
    "comments": "Serum Progesterone is within normal physiological limits for the corresponding phase.",
    "parameters": [
      {
        "id": "p-progesterone-progesterone",
        "testId": "t-progesterone",
        "parameterName": "Progesterone",
        "unit": "ng/mL",
        "maleRange": "<1.0",
        "femaleRange": "0.1-25",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-prolactin",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Prolactin",
    "price": 700,
    "active": true,
    "comments": "Serum prolactin is within normal physiological baseline (< 20 ng/mL in males, < 25 ng/mL in non-pregnant females). No hyperprolactinemia.",
    "parameters": [
      {
        "id": "p-prolactin-prolactin",
        "testId": "t-prolactin",
        "parameterName": "Prolactin",
        "unit": "ng/mL",
        "maleRange": "4-15.2",
        "femaleRange": "4.8-23.3",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-psa",
    "type": "PROFILE",
    "category": "Endocrinology & Hormones",
    "testName": "Prostate Specific Antigen (PSA Total)",
    "price": 650,
    "active": true,
    "parameters": [
      {
        "id": "p-psa-val",
        "testId": "t-psa",
        "parameterName": "Total PSA",
        "unit": "ng/mL",
        "maleRange": "< 4.0",
        "femaleRange": "N/A",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-psa-psa-total",
        "testId": "t-psa",
        "parameterName": "PSA Total",
        "unit": "ng/mL",
        "maleRange": "0-4",
        "femaleRange": "-",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      }
    ],
    "comments": "Total PSA is within normal age-specific reference interval (< 4.0 ng/mL). Clinical correlation and digital rectal examination recommended if symptoms warrant."
  },
  {
    "id": "t-pt-inr",
    "type": "PROFILE",
    "category": "Coagulation",
    "testName": "Prothrombin Time",
    "price": 300,
    "active": true,
    "comments": "Prothrombin Time and International Normalized Ratio (INR) are within therapeutic / physiological reference limits. Normal extrinsic pathway function.",
    "parameters": [
      {
        "id": "p-pt-inr-pt",
        "testId": "t-pt-inr",
        "parameterName": "PT",
        "unit": "seconds",
        "maleRange": "11-13.5",
        "femaleRange": "11-13.5",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-pt-inr-inr",
        "testId": "t-pt-inr",
        "parameterName": "INR",
        "unit": "",
        "maleRange": "0.8-1.1",
        "femaleRange": "0.8-1.1",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      }
    ]
  },
  {
    "id": "t-ptinr",
    "type": "PROFILE",
    "category": "Coagulation & Hematology",
    "testName": "Prothrombin Time & INR (PT / INR)",
    "price": 250,
    "active": true,
    "parameters": [
      {
        "id": "p-pt-test",
        "testId": "t-ptinr",
        "parameterName": "Patient PT",
        "unit": "Seconds",
        "maleRange": "11.0 - 15.0",
        "femaleRange": "11.0 - 15.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-pt-ctrl",
        "testId": "t-ptinr",
        "parameterName": "Control PT",
        "unit": "Seconds",
        "maleRange": "12.0 - 13.0",
        "femaleRange": "12.0 - 13.0",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-inr-val",
        "testId": "t-ptinr",
        "parameterName": "INR",
        "unit": "",
        "maleRange": "0.8 - 1.2",
        "femaleRange": "0.8 - 1.2",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      }
    ],
    "comments": "Prothrombin Time and International Normalized Ratio (INR) are within therapeutic / physiological reference limits. Normal extrinsic pathway function."
  },
  {
    "id": "t-quantiferon",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "Quantiferon TB Gold",
    "price": 3000,
    "active": true,
    "comments": "QuantiFERON-TB Gold Plus: Negative for Mycobacterium tuberculosis infection. Normal interferon-gamma response to control mitogen.",
    "parameters": [
      {
        "id": "p-quantiferon-tb-gold-result",
        "testId": "t-quantiferon",
        "parameterName": "TB Gold Result",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative",
          "Indeterminate"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-reticulocyte",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Reticulocyte Count",
    "price": 200,
    "active": true,
    "comments": "Reticulocyte count provides an effective measure of erythropoietic activity in the bone marrow. Normal reticulocyte production index indicates adequate marrow response.",
    "parameters": [
      {
        "id": "p-reticulocyte-reticulocyte-count",
        "testId": "t-reticulocyte",
        "parameterName": "Reticulocyte Count",
        "unit": "%",
        "maleRange": "0.5-1.5",
        "femaleRange": "0.5-1.5",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-rh-factor",
    "type": "TEST",
    "category": "Serology",
    "testName": "Rh Factor",
    "price": 50,
    "active": true,
    "comments": "Rh Factor (D Antigen) test performed; result documented accordingly.",
    "parameters": [
      {
        "id": "p-rh-factor-rh-factor",
        "testId": "t-rh-factor",
        "parameterName": "Rh Factor",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ra-factor",
    "type": "TEST",
    "category": "Serology",
    "testName": "Rheumatoid Factor",
    "price": 300,
    "active": true,
    "comments": "Rheumatoid Factor parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-ra-factor-ra-factor",
        "testId": "t-ra-factor",
        "parameterName": "RA Factor",
        "unit": "IU/mL",
        "maleRange": "<14",
        "femaleRange": "<14",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ra",
    "type": "TEST",
    "category": "Serology & Immunology",
    "testName": "Rheumatoid Factor (RA / RF Quantitative)",
    "price": 300,
    "active": true,
    "parameters": [
      {
        "id": "p-ra-val",
        "testId": "t-ra",
        "parameterName": "RA Factor (Quantitative)",
        "unit": "IU/mL",
        "maleRange": "< 20.0",
        "femaleRange": "< 20.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Quantitative Rheumatoid Factor is within normal limits (< 14 IU/mL). Seronegative for rheumatoid arthritis IgM autoantibodies."
  },
  {
    "id": "t-scrub-typhus",
    "type": "TEST",
    "category": "Serology",
    "testName": "Scrub Typhus IgM",
    "price": 900,
    "active": true,
    "comments": "Scrub Typhus IgM antibody is Negative. No evidence of acute Orientia tsutsugamushi infection.",
    "parameters": [
      {
        "id": "p-scrub-typhus-scrub-typhus-igm",
        "testId": "t-scrub-typhus",
        "parameterName": "Scrub Typhus IgM",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-semen",
    "type": "PROFILE",
    "category": "Clinical Pathology",
    "testName": "Semen Analysis (Complete Seminogram)",
    "price": 400,
    "active": true,
    "parameters": [
      {
        "id": "p-sm-vol",
        "testId": "t-semen",
        "parameterName": "Volume",
        "unit": "mL",
        "maleRange": "1.5 - 5.0",
        "femaleRange": "N/A",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-sm-liq",
        "testId": "t-semen",
        "parameterName": "Liquefaction Time",
        "unit": "Minutes",
        "maleRange": "15 - 30",
        "femaleRange": "N/A",
        "resultType": "Text",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-sm-ph",
        "testId": "t-semen",
        "parameterName": "pH Reaction",
        "unit": "",
        "maleRange": "7.2 - 8.0",
        "femaleRange": "N/A",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-sm-count",
        "testId": "t-semen",
        "parameterName": "Total Sperm Count",
        "unit": "mil/mL",
        "maleRange": "> 15.0",
        "femaleRange": "N/A",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-sm-rapid",
        "testId": "t-semen",
        "parameterName": "Rapid Progressive Motility (Grade A)",
        "unit": "%",
        "maleRange": "> 25",
        "femaleRange": "N/A",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-sm-slow",
        "testId": "t-semen",
        "parameterName": "Slow Progressive Motility (Grade B)",
        "unit": "%",
        "maleRange": "> 15",
        "femaleRange": "N/A",
        "resultType": "Number",
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-sm-nonmot",
        "testId": "t-semen",
        "parameterName": "Non-Motile Sperm",
        "unit": "%",
        "maleRange": "< 40",
        "femaleRange": "N/A",
        "resultType": "Number",
        "parameterOrder": 7,
        "active": true
      },
      {
        "id": "p-sm-morph",
        "testId": "t-semen",
        "parameterName": "Normal Morphology",
        "unit": "%",
        "maleRange": "> 4.0",
        "femaleRange": "N/A",
        "resultType": "Number",
        "parameterOrder": 8,
        "active": true
      },
      {
        "id": "p-sm-pus",
        "testId": "t-semen",
        "parameterName": "Pus Cells",
        "unit": "/hpf",
        "maleRange": "0 - 2",
        "femaleRange": "N/A",
        "resultType": "Number",
        "parameterOrder": 9,
        "active": true
      }
    ],
    "comments": "Complete Seminogram performed according to WHO guidelines. Sperm count, motility, vitality, and morphology evaluated."
  },
  {
    "id": "t-serum-albumin",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Serum Albumin",
    "price": 100,
    "active": true,
    "comments": "Serum albumin is within normal limits (3.5 - 5.0 g/dL), reflecting intact hepatic synthesis and normal nutritional status.",
    "parameters": [
      {
        "id": "p-serum-albumin-albumin",
        "testId": "t-serum-albumin",
        "parameterName": "Albumin",
        "unit": "g/dL",
        "maleRange": "3.5-5.0",
        "femaleRange": "3.5-5.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-serum-ammonia",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Serum Ammonia",
    "price": 1500,
    "active": true,
    "comments": "Plasma ammonia level is within normal range (15 - 45 umol/L). No hyperammonemia or metabolic encephalopathy indicated.",
    "parameters": [
      {
        "id": "p-serum-ammonia-ammonia",
        "testId": "t-serum-ammonia",
        "parameterName": "Ammonia",
        "unit": "umol/L",
        "maleRange": "15-45",
        "femaleRange": "15-45",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-serum-chloride",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Serum Chloride",
    "price": 150,
    "active": true,
    "comments": "Serum chloride is within normal reference range (98 - 107 mmol/L). Acid-base balance appears intact.",
    "parameters": [
      {
        "id": "p-serum-chloride-chloride",
        "testId": "t-serum-chloride",
        "parameterName": "Chloride",
        "unit": "mmol/L",
        "maleRange": "98-107",
        "femaleRange": "98-107",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-serum-copper",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Serum Copper",
    "price": 1200,
    "active": true,
    "comments": "Serum copper level is within normal physiological limits (70 - 140 ug/dL). Normal ceruloplasmin-related copper homeostasis.",
    "parameters": [
      {
        "id": "p-serum-copper-copper",
        "testId": "t-serum-copper",
        "parameterName": "Copper",
        "unit": "ug/dL",
        "maleRange": "70-140",
        "femaleRange": "80-155",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-cortisol",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Serum Cortisol",
    "price": 900,
    "active": true,
    "comments": "Morning serum cortisol is within normal circadian reference range (6 - 23 ug/dL). Intact adrenal corticotropic axis.",
    "parameters": [
      {
        "id": "p-cortisol-cortisol",
        "testId": "t-cortisol",
        "parameterName": "Cortisol",
        "unit": "ug/dL",
        "maleRange": "6.2-19.4",
        "femaleRange": "6.2-19.4",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-creatinine",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Serum Creatinine",
    "price": 100,
    "active": true,
    "comments": "Serum Creatinine is within physiological limits, indicating normal glomerular filtration rate and renal excretory function.",
    "parameters": [
      {
        "id": "p-creatinine-creatinine",
        "testId": "t-creatinine",
        "parameterName": "Creatinine",
        "unit": "mg/dL",
        "maleRange": "0.7-1.3",
        "femaleRange": "0.6-1.1",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-serum-iron",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Serum Iron",
    "price": 300,
    "active": true,
    "comments": "Serum iron is within normal physiological limits (60 - 170 ug/dL).",
    "parameters": [
      {
        "id": "p-serum-iron-iron",
        "testId": "t-serum-iron",
        "parameterName": "Iron",
        "unit": "ug/dL",
        "maleRange": "65-175",
        "femaleRange": "50-170",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-lead",
    "type": "TEST",
    "category": "Toxicology",
    "testName": "Serum Lead Level",
    "price": 1500,
    "active": true,
    "comments": "Whole Blood Lead Level: Within acceptable non-exposed reference range (< 5 ug/dL). No lead toxicity detected.",
    "parameters": [
      {
        "id": "p-lead-lead",
        "testId": "t-lead",
        "parameterName": "Lead",
        "unit": "ug/dL",
        "maleRange": "<5",
        "femaleRange": "<5",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-serum-magnesium",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Serum Magnesium",
    "price": 200,
    "active": true,
    "comments": "Serum magnesium is within normal therapeutic limits (1.7 - 2.4 mg/dL). Normal intracellular cation balance.",
    "parameters": [
      {
        "id": "p-serum-magnesium-magnesium",
        "testId": "t-serum-magnesium",
        "parameterName": "Magnesium",
        "unit": "mg/dL",
        "maleRange": "1.7-2.2",
        "femaleRange": "1.7-2.2",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-osmolality",
    "type": "TEST",
    "category": "ABG",
    "testName": "Serum Osmolality",
    "price": 600,
    "active": true,
    "comments": "Serum Osmolality is within normal physiological limits (275 - 295 mOsm/kg). Normal hydration and tonicity.",
    "parameters": [
      {
        "id": "p-osmolality-osmolality",
        "testId": "t-osmolality",
        "parameterName": "Osmolality",
        "unit": "mOsm/kg",
        "maleRange": "275-295",
        "femaleRange": "275-295",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-paracetamol",
    "type": "TEST",
    "category": "Toxicology",
    "testName": "Serum Paracetamol Level",
    "price": 1200,
    "active": true,
    "comments": "Serum Paracetamol (Acetaminophen) Level is within sub-toxic therapeutic range (< 20 ug/mL). No hepatotoxic risk threshold exceeded.",
    "parameters": [
      {
        "id": "p-paracetamol-paracetamol",
        "testId": "t-paracetamol",
        "parameterName": "Paracetamol",
        "unit": "ug/mL",
        "maleRange": "10-20",
        "femaleRange": "10-20",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-serum-phosphorus",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Serum Phosphorus",
    "price": 150,
    "active": true,
    "comments": "Serum inorganic phosphorus is within normal physiological limits (2.5 - 4.5 mg/dL). Normal mineral homeostasis.",
    "parameters": [
      {
        "id": "p-serum-phosphorus-phosphorus",
        "testId": "t-serum-phosphorus",
        "parameterName": "Phosphorus",
        "unit": "mg/dL",
        "maleRange": "2.5-4.5",
        "femaleRange": "2.5-4.5",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-serum-potassium",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Serum Potassium",
    "price": 150,
    "active": true,
    "comments": "Serum potassium is within optimal physiological limits (3.5 - 5.1 mmol/L). Normal neuromuscular and cardiac conduction balance.",
    "parameters": [
      {
        "id": "p-serum-potassium-potassium",
        "testId": "t-serum-potassium",
        "parameterName": "Potassium",
        "unit": "mmol/L",
        "maleRange": "3.5-5.1",
        "femaleRange": "3.5-5.1",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-serum-sodium",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Serum Sodium",
    "price": 150,
    "active": true,
    "comments": "Serum sodium level is within normal electrolyte balance limits (135 - 145 mmol/L). Normal extracellular fluid osmolality maintained.",
    "parameters": [
      {
        "id": "p-serum-sodium-sodium",
        "testId": "t-serum-sodium",
        "parameterName": "Sodium",
        "unit": "mmol/L",
        "maleRange": "135-145",
        "femaleRange": "135-145",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-serum-zinc",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Serum Zinc",
    "price": 1200,
    "active": true,
    "comments": "Serum zinc level is within normal nutritional trace element range (70 - 120 ug/dL).",
    "parameters": [
      {
        "id": "p-serum-zinc-zinc",
        "testId": "t-serum-zinc",
        "parameterName": "Zinc",
        "unit": "ug/dL",
        "maleRange": "70-120",
        "femaleRange": "70-120",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-ast",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "SGOT / AST",
    "price": 120,
    "active": true,
    "comments": "SGOT / AST parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-ast-ast",
        "testId": "t-ast",
        "parameterName": "AST",
        "unit": "U/L",
        "maleRange": "5-40",
        "femaleRange": "5-40",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-alt",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "SGPT / ALT",
    "price": 120,
    "active": true,
    "comments": "SGPT / ALT parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-alt-alt",
        "testId": "t-alt",
        "parameterName": "ALT",
        "unit": "U/L",
        "maleRange": "5-41",
        "femaleRange": "5-41",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-sickling",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Sickling Test",
    "price": 250,
    "active": true,
    "comments": "Sickling test is Negative. No sickle-shaped erythrocytes observed under sodium metabisulfite deoxygenation. Normal adult hemoglobin profile indicated.",
    "parameters": [
      {
        "id": "p-sickling-sickling",
        "testId": "t-sickling",
        "parameterName": "Sickling",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-sodium",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Sodium (Serum Na+)",
    "price": 150,
    "active": true,
    "parameters": [
      {
        "id": "p-na-single",
        "testId": "t-sodium",
        "parameterName": "Serum Sodium (Na+)",
        "unit": "mEq/L",
        "maleRange": "135 - 145",
        "femaleRange": "135 - 145",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Serum Sodium is within normal physiological limits (135 - 145 mmol/L). Normal extracellular fluid osmolality and hydration status."
  },
  {
    "id": "t-sputum-cs",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "Sputum Culture & Sensitivity",
    "price": 600,
    "active": true,
    "comments": "Sputum Culture & Sensitivity: Commensal upper respiratory flora isolated. No significant growth of respiratory pathogens.",
    "parameters": [
      {
        "id": "p-sputum-cs-organism-isolated",
        "testId": "t-sputum-cs",
        "parameterName": "Organism Isolated",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-stool-cs",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "Stool Culture & Sensitivity",
    "price": 500,
    "active": true,
    "comments": "Stool Culture & Sensitivity: No enteric pathogenic organisms (Salmonella, Shigella, Vibrio, or pathogenic E. coli) isolated.",
    "parameters": [
      {
        "id": "p-stool-cs-organism-isolated",
        "testId": "t-stool-cs",
        "parameterName": "Organism Isolated",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-fobt",
    "type": "TEST",
    "category": "Clinical Pathology",
    "testName": "Stool Occult Blood",
    "price": 150,
    "active": true,
    "comments": "Fecal Occult Blood Test (FOBT) is Negative. No microscopic gastrointestinal bleeding detected.",
    "parameters": [
      {
        "id": "p-fobt-occult-blood",
        "testId": "t-fobt",
        "parameterName": "Occult Blood",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-stool",
    "type": "PROFILE",
    "category": "Clinical Pathology",
    "testName": "Stool Routine & Microscopic Examination",
    "price": 150,
    "active": true,
    "parameters": [
      {
        "id": "p-st-color",
        "testId": "t-stool",
        "parameterName": "Color",
        "unit": "",
        "maleRange": "Yellowish Brown",
        "femaleRange": "Yellowish Brown",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-st-cons",
        "testId": "t-stool",
        "parameterName": "Consistency",
        "unit": "",
        "maleRange": "Formed / Semi-formed",
        "femaleRange": "Formed / Semi-formed",
        "resultType": "Dropdown",
        "resultOptions": [
          "Formed",
          "Semi-formed",
          "Loose / Watery",
          "Mucous"
        ],
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-st-mucus",
        "testId": "t-stool",
        "parameterName": "Mucus",
        "unit": "",
        "maleRange": "Absent",
        "femaleRange": "Absent",
        "resultType": "Dropdown",
        "resultOptions": [
          "Absent",
          "Present"
        ],
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-st-blood",
        "testId": "t-stool",
        "parameterName": "Occult Blood",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Positive/Negative",
        "resultOptions": [
          "Negative",
          "Positive"
        ],
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-st-pus",
        "testId": "t-stool",
        "parameterName": "Pus Cells",
        "unit": "/hpf",
        "maleRange": "0 - 2",
        "femaleRange": "0 - 2",
        "resultType": "Number",
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-st-rbc",
        "testId": "t-stool",
        "parameterName": "RBCs",
        "unit": "/hpf",
        "maleRange": "Nil",
        "femaleRange": "Nil",
        "resultType": "Number",
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-st-ova",
        "testId": "t-stool",
        "parameterName": "Ova / Parasites",
        "unit": "",
        "maleRange": "Not Seen",
        "femaleRange": "Not Seen",
        "resultType": "Text",
        "parameterOrder": 7,
        "active": true
      },
      {
        "id": "p-st-cysts",
        "testId": "t-stool",
        "parameterName": "Cysts (E. histolytica / Giardia)",
        "unit": "",
        "maleRange": "Not Seen",
        "femaleRange": "Not Seen",
        "resultType": "Text",
        "parameterOrder": 8,
        "active": true
      },
      {
        "id": "p-stool-colour",
        "testId": "t-stool",
        "parameterName": "Colour",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 9,
        "active": true
      },
      {
        "id": "p-stool-ova-cyst",
        "testId": "t-stool",
        "parameterName": "Ova/Cyst",
        "unit": "",
        "maleRange": "Absent",
        "femaleRange": "Absent",
        "resultType": "Text",
        "parameterOrder": 10,
        "active": true
      }
    ],
    "comments": "Stool Routine and Microscopic examination shows normal brown formed consistency. No protozoal cysts, helminthic ova, trophozoites, pus cells, or RBCs seen."
  },
  {
    "id": "t-synovial",
    "type": "TEST",
    "category": "Clinical Pathology",
    "testName": "Synovial Fluid Analysis",
    "price": 1200,
    "active": true,
    "comments": "Synovial Fluid Analysis: Normal clear viscous joint fluid without inflammatory leucocytosis or birefringent crystals.",
    "parameters": [
      {
        "id": "p-synovial-appearance",
        "testId": "t-synovial",
        "parameterName": "Appearance",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-testosterone",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Testosterone Total",
    "price": 800,
    "active": true,
    "comments": "Total serum testosterone is within normal physiological limits for biological sex and age.",
    "parameters": [
      {
        "id": "p-testosterone-testosterone",
        "testId": "t-testosterone",
        "parameterName": "Testosterone",
        "unit": "ng/dL",
        "maleRange": "280-1100",
        "femaleRange": "15-70",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-throat-cs",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "Throat Swab Culture",
    "price": 450,
    "active": true,
    "comments": "Throat Swab Culture: Normal throat commensals grown. Negative for Beta-hemolytic Streptococcus Group A (Streptococcus pyogenes).",
    "parameters": [
      {
        "id": "p-throat-cs-organism-isolated",
        "testId": "t-throat-cs",
        "parameterName": "Organism Isolated",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-thyroid",
    "type": "PROFILE",
    "category": "Endocrinology & Hormones",
    "testName": "Thyroid Profile (Total T3, Total T4, TSH)",
    "price": 450,
    "active": true,
    "comments": "Euthyroid profile. Total T3, Total T4 and TSH levels within biological reference interval.",
    "parameters": [
      {
        "id": "p-t3",
        "testId": "t-thyroid",
        "parameterName": "Triiodothyronine (Total T3)",
        "unit": "ng/dL",
        "maleRange": "80.0 - 200.0",
        "femaleRange": "80.0 - 200.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-t4",
        "testId": "t-thyroid",
        "parameterName": "Thyroxine (Total T4)",
        "unit": "µg/dL",
        "maleRange": "4.5 - 12.0",
        "femaleRange": "4.5 - 12.0",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-tsh",
        "testId": "t-thyroid",
        "parameterName": "Thyroid Stimulating Hormone (TSH)",
        "unit": "µIU/mL",
        "maleRange": "0.35 - 5.50",
        "femaleRange": "0.35 - 5.50",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      }
    ],
    "subCategory": "Thyroid Profile"
  },
  {
    "id": "t-tsh",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Thyroid Stimulating Hormone",
    "price": 350,
    "active": true,
    "comments": "Thyroid Stimulating Hormone (TSH) within normal range (0.4 - 4.2 uIU/mL), indicating euthyroid pituitary-thyroid axis.",
    "parameters": [
      {
        "id": "p-tsh-tsh",
        "testId": "t-tsh",
        "parameterName": "TSH",
        "unit": "uIU/mL",
        "maleRange": "0.4-4.0",
        "femaleRange": "0.4-4.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-t4-total",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Thyroxine",
    "price": 300,
    "active": true,
    "comments": "Total Thyroxine (T4) within normal physiological limits.",
    "parameters": [
      {
        "id": "p-t4-total-t4",
        "testId": "t-t4-total",
        "parameterName": "T4",
        "unit": "ug/dL",
        "maleRange": "5.1-14.1",
        "femaleRange": "5.1-14.1",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-torch",
    "type": "PROFILE",
    "category": "Serology",
    "testName": "TORCH Panel",
    "price": 1500,
    "active": true,
    "comments": "TORCH Panel screening: Toxoplasma, Rubella, Cytomegalovirus (CMV), and Herpes Simplex Virus (HSV) antibody profiles evaluated.",
    "parameters": [
      {
        "id": "p-torch-toxoplasma-igg",
        "testId": "t-torch",
        "parameterName": "Toxoplasma IgG",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-torch-rubella-igg",
        "testId": "t-torch",
        "parameterName": "Rubella IgG",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-torch-cmv-igg",
        "testId": "t-torch",
        "parameterName": "CMV IgG",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-torch-hsv-igg",
        "testId": "t-torch",
        "parameterName": "HSV IgG",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 4,
        "active": true
      }
    ]
  },
  {
    "id": "t-bilirubin-total",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Total Bilirubin",
    "price": 100,
    "active": true,
    "comments": "Total Bilirubin parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-bilirubin-total-bilirubin-total",
        "testId": "t-bilirubin-total",
        "parameterName": "Bilirubin Total",
        "unit": "mg/dL",
        "maleRange": "0.3-1.2",
        "femaleRange": "0.3-1.2",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-cholesterol",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Total Cholesterol",
    "price": 150,
    "active": true,
    "comments": "Total Cholesterol parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-cholesterol-cholesterol-total",
        "testId": "t-cholesterol",
        "parameterName": "Cholesterol Total",
        "unit": "mg/dL",
        "maleRange": "<200",
        "femaleRange": "<200",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-tibc",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Total Iron Binding Capacity",
    "price": 350,
    "active": true,
    "comments": "Total Iron Binding Capacity (TIBC) is within normal transferrin binding range (240 - 450 ug/dL).",
    "parameters": [
      {
        "id": "p-tibc-tibc",
        "testId": "t-tibc",
        "parameterName": "TIBC",
        "unit": "ug/dL",
        "maleRange": "250-450",
        "femaleRange": "250-450",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-tlc",
    "type": "TEST",
    "category": "Hematology",
    "testName": "Total Leukocyte Count (TLC / WBC)",
    "price": 90,
    "active": true,
    "parameters": [
      {
        "id": "p-tlc-single",
        "testId": "t-tlc",
        "parameterName": "Total Leukocyte Count (TLC)",
        "unit": "/cumm",
        "maleRange": "4000 - 11000",
        "femaleRange": "4000 - 11000",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Total Leukocyte Count (TLC) is within normal reference range (4,000 - 11,000 /cumm). Normal bone marrow granulocytic and lymphoid cellularity."
  },
  {
    "id": "t-total-protein",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Total Protein",
    "price": 100,
    "active": true,
    "comments": "Total serum protein is within normal reference limits with appropriate albumin-to-globulin distribution.",
    "parameters": [
      {
        "id": "p-total-protein-total-protein",
        "testId": "t-total-protein",
        "parameterName": "Total Protein",
        "unit": "g/dL",
        "maleRange": "6.4-8.3",
        "femaleRange": "6.4-8.3",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-protein-profile",
    "type": "PROFILE",
    "category": "Biochemistry",
    "testName": "Total Protein & Albumin / Globulin Profile",
    "price": 220,
    "active": true,
    "parameters": [
      {
        "id": "p-prot-tot",
        "testId": "t-protein-profile",
        "parameterName": "Total Protein",
        "unit": "g/dL",
        "maleRange": "6.0 - 8.3",
        "femaleRange": "6.0 - 8.3",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-prot-alb",
        "testId": "t-protein-profile",
        "parameterName": "Serum Albumin",
        "unit": "g/dL",
        "maleRange": "3.5 - 5.0",
        "femaleRange": "3.5 - 5.0",
        "resultType": "Number",
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-prot-glob",
        "testId": "t-protein-profile",
        "parameterName": "Serum Globulin",
        "unit": "g/dL",
        "maleRange": "2.0 - 3.5",
        "femaleRange": "2.0 - 3.5",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-prot-ag",
        "testId": "t-protein-profile",
        "parameterName": "Albumin / Globulin (A/G) Ratio",
        "unit": "",
        "maleRange": "1.2 - 2.2",
        "femaleRange": "1.2 - 2.2",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      }
    ],
    "comments": "Total Protein, Serum Albumin, Globulin, and A/G ratio are within normal reference limits. Intact protein metabolism and hepatic synthesis."
  },
  {
    "id": "t-triglycerides",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Triglycerides",
    "price": 150,
    "active": true,
    "comments": "Triglycerides parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-triglycerides-triglycerides",
        "testId": "t-triglycerides",
        "parameterName": "Triglycerides",
        "unit": "mg/dL",
        "maleRange": "<150",
        "femaleRange": "<150",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-t3-total",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Triiodothyronine",
    "price": 300,
    "active": true,
    "comments": "Total Triiodothyronine (T3) within normal limits. Normal circulating thyroid hormone pool.",
    "parameters": [
      {
        "id": "p-t3-total-t3",
        "testId": "t-t3-total",
        "parameterName": "T3",
        "unit": "ng/dL",
        "maleRange": "80-200",
        "femaleRange": "80-200",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-troponin-i",
    "type": "TEST",
    "category": "Cardiac Markers",
    "testName": "Troponin I",
    "price": 1000,
    "active": true,
    "comments": "Quantitative Cardiac Troponin-I is within normal reference range (< 0.04 ng/mL). No evidence of acute myocardial injury. Serial testing recommended if symptoms are acute.",
    "parameters": [
      {
        "id": "p-troponin-i-troponin-i",
        "testId": "t-troponin-i",
        "parameterName": "Troponin I",
        "unit": "ng/mL",
        "maleRange": "<0.04",
        "femaleRange": "<0.04",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-tropi",
    "type": "TEST",
    "category": "Cardiac Markers",
    "testName": "Troponin-I (Cardiac Troponin Quantitative)",
    "price": 850,
    "active": true,
    "parameters": [
      {
        "id": "p-tropi-val",
        "testId": "t-tropi",
        "parameterName": "Troponin-I (Cardiac)",
        "unit": "ng/mL",
        "maleRange": "< 0.04",
        "femaleRange": "< 0.04",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Quantitative Cardiac Troponin-I is within normal reference range (< 0.04 ng/mL). No evidence of acute myocardial injury. Serial testing recommended if symptoms are acute."
  },
  {
    "id": "t-typhidot",
    "type": "TEST",
    "category": "Serology",
    "testName": "Typhidot IgM",
    "price": 500,
    "active": true,
    "comments": "Typhidot IgM is Negative. No serological evidence of acute Salmonella typhi infection.",
    "parameters": [
      {
        "id": "p-typhidot-typhidot-igm",
        "testId": "t-typhidot",
        "parameterName": "Typhidot IgM",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-typhoid-tube",
    "type": "PROFILE",
    "category": "Serology & Immunology",
    "testName": "Typhoid Fever Comprehensive (Widal Slide & Tube)",
    "price": 250,
    "active": true,
    "parameters": [
      {
        "id": "p-w-to",
        "testId": "t-typhoid-tube",
        "parameterName": "S. Typhi \"O\" Titre",
        "unit": "Titre",
        "maleRange": "< 1:80",
        "femaleRange": "< 1:80",
        "resultType": "Dropdown",
        "resultOptions": [
          "Negative (< 1:80)",
          "Positive 1:80",
          "Positive 1:160",
          "Positive 1:320",
          "Positive 1:640"
        ],
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-w-th",
        "testId": "t-typhoid-tube",
        "parameterName": "S. Typhi \"H\" Titre",
        "unit": "Titre",
        "maleRange": "< 1:80",
        "femaleRange": "< 1:80",
        "resultType": "Dropdown",
        "resultOptions": [
          "Negative (< 1:80)",
          "Positive 1:80",
          "Positive 1:160",
          "Positive 1:320",
          "Positive 1:640"
        ],
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-w-ah",
        "testId": "t-typhoid-tube",
        "parameterName": "S. Paratyphi \"AH\" Titre",
        "unit": "Titre",
        "maleRange": "< 1:80",
        "femaleRange": "< 1:80",
        "resultType": "Dropdown",
        "resultOptions": [
          "Negative (< 1:80)",
          "Positive 1:80",
          "Positive 1:160"
        ],
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-w-bh",
        "testId": "t-typhoid-tube",
        "parameterName": "S. Paratyphi \"BH\" Titre",
        "unit": "Titre",
        "maleRange": "< 1:80",
        "femaleRange": "< 1:80",
        "resultType": "Dropdown",
        "resultOptions": [
          "Negative (< 1:80)",
          "Positive 1:80",
          "Positive 1:160"
        ],
        "parameterOrder": 4,
        "active": true
      }
    ],
    "comments": "Widal Slide & Tube Agglutination: Titres for Salmonella typhi (TO, TH) and paratyphi (AH, BH) are below diagnostic thresholds (< 1:80). Retest in 7-10 days if pyrexia continues."
  },
  {
    "id": "t-uric-acid",
    "type": "TEST",
    "category": "Biochemistry",
    "testName": "Uric Acid",
    "price": 150,
    "active": true,
    "comments": "Uric Acid parameters are within expected clinical reference ranges. Clinical correlation recommended.",
    "parameters": [
      {
        "id": "p-uric-acid-uric-acid",
        "testId": "t-uric-acid",
        "parameterName": "Uric Acid",
        "unit": "mg/dL",
        "maleRange": "3.5-7.2",
        "femaleRange": "2.6-6.0",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-urine-24hr-protein",
    "type": "TEST",
    "category": "Clinical Pathology",
    "testName": "Urine 24hr Protein",
    "price": 600,
    "active": true,
    "comments": "24-Hour Urine Protein is within normal physiological limits (< 150 mg/24hr). Normal glomerular capillary wall permselectivity.",
    "parameters": [
      {
        "id": "p-urine-24hr-protein-24hr-urine-protein",
        "testId": "t-urine-24hr-protein",
        "parameterName": "24hr Urine Protein",
        "unit": "mg/24hr",
        "maleRange": "<150",
        "femaleRange": "<150",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-urine-cs",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "Urine Culture & Sensitivity",
    "price": 500,
    "active": true,
    "comments": "Urine Culture & Sensitivity: After 48 hours of aerobic incubation at 37°C, no significant bacterial growth observed (< 10,000 CFU/mL). Normal sterile specimen.",
    "parameters": [
      {
        "id": "p-urine-cs-organism-isolated",
        "testId": "t-urine-cs",
        "parameterName": "Organism Isolated",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-acr",
    "type": "TEST",
    "category": "Clinical Pathology",
    "testName": "Urine Microalbumin/Creatinine Ratio",
    "price": 700,
    "active": true,
    "comments": "Urine Albumin-to-Creatinine Ratio (ACR) is within normal reference range (< 30 mg/g creatinine). Normal renal microvascular integrity.",
    "parameters": [
      {
        "id": "p-acr-acr",
        "testId": "t-acr",
        "parameterName": "ACR",
        "unit": "mg/g",
        "maleRange": "<30",
        "femaleRange": "<30",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-upt",
    "type": "PROFILE",
    "category": "Clinical Pathology",
    "testName": "Urine Pregnancy Test (UPT Card)",
    "price": 100,
    "active": true,
    "parameters": [
      {
        "id": "p-upt-res",
        "testId": "t-upt",
        "parameterName": "Urine Pregnancy Card Test",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Positive/Negative",
        "resultOptions": [
          "Negative",
          "Positive"
        ],
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-upt-upt",
        "testId": "t-upt",
        "parameterName": "UPT",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Dropdown",
        "resultOptions": [
          "Positive",
          "Negative"
        ],
        "parameterOrder": 2,
        "active": true
      }
    ],
    "comments": "Urine Pregnancy Test (hCG chromatographic card) performed on first-morning urine sample. Test result documented."
  },
  {
    "id": "t-urine",
    "type": "PROFILE",
    "category": "Clinical Pathology",
    "testName": "Urine Routine & Microscopic Examination (15 Parameters)",
    "price": 150,
    "active": true,
    "comments": "No significant microscopic sediment, casts or pathological crystals observed. Albumin and glucose negative.",
    "parameters": [
      {
        "id": "p-u-color",
        "testId": "t-urine",
        "parameterName": "Color",
        "unit": "",
        "maleRange": "Pale Yellow",
        "femaleRange": "Pale Yellow",
        "resultType": "Dropdown",
        "resultOptions": [
          "Pale Yellow",
          "Yellow",
          "Amber",
          "Straw",
          "Dark Yellow",
          "Reddish"
        ],
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-u-trans",
        "testId": "t-urine",
        "parameterName": "Appearance / Transparency",
        "unit": "",
        "maleRange": "Clear",
        "femaleRange": "Clear",
        "resultType": "Dropdown",
        "resultOptions": [
          "Clear",
          "Slightly Hazy",
          "Turbid",
          "Cloudy"
        ],
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-u-ph",
        "testId": "t-urine",
        "parameterName": "pH Reaction",
        "unit": "",
        "maleRange": "5.0 - 8.0",
        "femaleRange": "5.0 - 8.0",
        "resultType": "Number",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-u-spgr",
        "testId": "t-urine",
        "parameterName": "Specific Gravity",
        "unit": "",
        "maleRange": "1.010 - 1.025",
        "femaleRange": "1.010 - 1.025",
        "resultType": "Number",
        "parameterOrder": 4,
        "active": true
      },
      {
        "id": "p-u-alb",
        "testId": "t-urine",
        "parameterName": "Protein (Albumin)",
        "unit": "",
        "maleRange": "Nil",
        "femaleRange": "Nil",
        "resultType": "Dropdown",
        "resultOptions": [
          "Nil",
          "Trace",
          "1+ (30 mg/dL)",
          "2+ (100 mg/dL)",
          "3+ (300 mg/dL)",
          "4+ (>1000 mg/dL)"
        ],
        "parameterOrder": 5,
        "active": true
      },
      {
        "id": "p-u-sug",
        "testId": "t-urine",
        "parameterName": "Glucose (Sugar)",
        "unit": "",
        "maleRange": "Nil",
        "femaleRange": "Nil",
        "resultType": "Dropdown",
        "resultOptions": [
          "Nil",
          "Trace",
          "1+ (0.5%)",
          "2+ (1.0%)",
          "3+ (2.0%)"
        ],
        "parameterOrder": 6,
        "active": true
      },
      {
        "id": "p-u-ket",
        "testId": "t-urine",
        "parameterName": "Ketone Bodies (Acetone)",
        "unit": "",
        "maleRange": "Nil",
        "femaleRange": "Nil",
        "resultType": "Dropdown",
        "resultOptions": [
          "Nil",
          "Trace",
          "Positive 1+",
          "Positive 2+",
          "Positive 3+"
        ],
        "parameterOrder": 7,
        "active": true
      },
      {
        "id": "p-u-bili",
        "testId": "t-urine",
        "parameterName": "Bile Pigments (Bilirubin)",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Negative",
          "Positive 1+",
          "Positive 2+",
          "Positive 3+"
        ],
        "parameterOrder": 8,
        "active": true
      },
      {
        "id": "p-u-uro",
        "testId": "t-urine",
        "parameterName": "Urobilinogen",
        "unit": "",
        "maleRange": "Normal",
        "femaleRange": "Normal",
        "resultType": "Dropdown",
        "resultOptions": [
          "Normal",
          "Increased",
          "Absent"
        ],
        "parameterOrder": 9,
        "active": true
      },
      {
        "id": "p-u-nit",
        "testId": "t-urine",
        "parameterName": "Nitrite",
        "unit": "",
        "maleRange": "Negative",
        "femaleRange": "Negative",
        "resultType": "Dropdown",
        "resultOptions": [
          "Negative",
          "Positive"
        ],
        "parameterOrder": 10,
        "active": true
      },
      {
        "id": "p-u-pus",
        "testId": "t-urine",
        "parameterName": "Pus Cells (Leukocytes)",
        "unit": "/hpf",
        "maleRange": "1 - 4",
        "femaleRange": "2 - 6",
        "resultType": "Number",
        "parameterOrder": 11,
        "active": true
      },
      {
        "id": "p-u-rbc",
        "testId": "t-urine",
        "parameterName": "Red Blood Cells (RBC)",
        "unit": "/hpf",
        "maleRange": "0 - 2",
        "femaleRange": "0 - 2",
        "resultType": "Number",
        "parameterOrder": 12,
        "active": true
      },
      {
        "id": "p-u-epi",
        "testId": "t-urine",
        "parameterName": "Epithelial Cells",
        "unit": "/hpf",
        "maleRange": "Occasional (1 - 3)",
        "femaleRange": "Few (2 - 5)",
        "resultType": "Text",
        "parameterOrder": 13,
        "active": true
      },
      {
        "id": "p-u-casts",
        "testId": "t-urine",
        "parameterName": "Casts",
        "unit": "/lpf",
        "maleRange": "Nil / Not Seen",
        "femaleRange": "Nil / Not Seen",
        "resultType": "Text",
        "parameterOrder": 14,
        "active": true
      },
      {
        "id": "p-u-cryst",
        "testId": "t-urine",
        "parameterName": "Crystals",
        "unit": "",
        "maleRange": "Nil / Not Seen",
        "femaleRange": "Nil / Not Seen",
        "resultType": "Text",
        "parameterOrder": 15,
        "active": true
      },
      {
        "id": "p-urine-colour",
        "testId": "t-urine",
        "parameterName": "Colour",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 16,
        "active": true
      }
    ]
  },
  {
    "id": "t-vdrl",
    "type": "TEST",
    "category": "Serology & Immunology",
    "testName": "VDRL / RPR (Syphilis Screening)",
    "price": 150,
    "active": true,
    "parameters": [
      {
        "id": "p-vdrl-res",
        "testId": "t-vdrl",
        "parameterName": "VDRL / RPR Flocculation",
        "unit": "",
        "maleRange": "Non-Reactive",
        "femaleRange": "Non-Reactive",
        "resultType": "Dropdown",
        "resultOptions": [
          "Non-Reactive (Negative)",
          "Reactive (Positive)"
        ],
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "RPR / VDRL non-treponemal flocculation test is Non-Reactive. No serological evidence of Treponema pallidum infection."
  },
  {
    "id": "t-vitb1",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Vitamin B1 (Thiamine)",
    "price": 1800,
    "active": true,
    "comments": "Vitamin B1 (Thiamine) is within normal nutritional reference limits (28 - 85 ug/L).",
    "parameters": [
      {
        "id": "p-vitb1-vitamin-b1",
        "testId": "t-vitb1",
        "parameterName": "Vitamin B1",
        "unit": "nmol/L",
        "maleRange": "70-180",
        "femaleRange": "70-180",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-vitb12",
    "type": "TEST",
    "category": "Vitamins & Nutrition",
    "testName": "Vitamin B12 (Cyanocobalamin)",
    "price": 750,
    "active": true,
    "parameters": [
      {
        "id": "p-vitb12-val",
        "testId": "t-vitb12",
        "parameterName": "Vitamin B12",
        "unit": "pg/mL",
        "maleRange": "211 - 911",
        "femaleRange": "211 - 911",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Serum Vitamin B12 is within normal reference range (211 - 911 pg/mL). Adequate cobalamin stores supporting neurological health and hematopoiesis."
  },
  {
    "id": "t-vitb6",
    "type": "TEST",
    "category": "Hormones",
    "testName": "Vitamin B6",
    "price": 1800,
    "active": true,
    "comments": "Vitamin B6 (Pyridoxal 5-Phosphate) is within normal physiological range (5 - 50 ug/L).",
    "parameters": [
      {
        "id": "p-vitb6-vitamin-b6",
        "testId": "t-vitb6",
        "parameterName": "Vitamin B6",
        "unit": "ng/mL",
        "maleRange": "5-50",
        "femaleRange": "5-50",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ]
  },
  {
    "id": "t-vitd",
    "type": "TEST",
    "category": "Vitamins & Nutrition",
    "testName": "Vitamin D3 (25-OH Cholecalciferol Total)",
    "price": 850,
    "active": true,
    "parameters": [
      {
        "id": "p-vitd-val",
        "testId": "t-vitd",
        "parameterName": "25-Hydroxy Vitamin D Total",
        "unit": "ng/mL",
        "maleRange": "30.0 - 100.0 (Sufficient)",
        "femaleRange": "30.0 - 100.0 (Sufficient)",
        "resultType": "Number",
        "parameterOrder": 1,
        "active": true
      }
    ],
    "comments": "Serum 25-Hydroxy Vitamin D3 is within sufficient clinical range (> 30 ng/mL). Adequate mineral homeostasis and bone health maintenance."
  },
  {
    "id": "t-widal",
    "type": "PROFILE",
    "category": "Serology & Immunology",
    "testName": "Widal Slide Test (Typhoid Screening)",
    "price": 200,
    "active": true,
    "comments": "Agglutination titres below diagnostic threshold for acute enteric fever. Retest in 7-10 days if fever persists.",
    "parameters": [
      {
        "id": "p-w-to-slide",
        "testId": "t-widal",
        "parameterName": "S. Typhi \"O\" Titre",
        "unit": "Titre",
        "maleRange": "< 1:80",
        "femaleRange": "< 1:80",
        "resultType": "Dropdown",
        "resultOptions": [
          "Negative (< 1:80)",
          "Positive 1:80",
          "Positive 1:160",
          "Positive 1:320"
        ],
        "parameterOrder": 1,
        "active": true
      },
      {
        "id": "p-w-th-slide",
        "testId": "t-widal",
        "parameterName": "S. Typhi \"H\" Titre",
        "unit": "Titre",
        "maleRange": "< 1:80",
        "femaleRange": "< 1:80",
        "resultType": "Dropdown",
        "resultOptions": [
          "Negative (< 1:80)",
          "Positive 1:80",
          "Positive 1:160",
          "Positive 1:320"
        ],
        "parameterOrder": 2,
        "active": true
      },
      {
        "id": "p-widal-s-typhi-o",
        "testId": "t-widal",
        "parameterName": "S. Typhi O",
        "unit": "titre",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 3,
        "active": true
      },
      {
        "id": "p-widal-s-typhi-h",
        "testId": "t-widal",
        "parameterName": "S. Typhi H",
        "unit": "titre",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 4,
        "active": true
      }
    ]
  },
  {
    "id": "t-wound-cs",
    "type": "TEST",
    "category": "Microbiology",
    "testName": "Wound Swab Culture",
    "price": 500,
    "active": true,
    "comments": "Wound Swab Culture: No pyogenic organisms isolated after 48 hours incubation. Normal commensal skin flora.",
    "parameters": [
      {
        "id": "p-wound-cs-organism-isolated",
        "testId": "t-wound-cs",
        "parameterName": "Organism Isolated",
        "unit": "",
        "maleRange": "",
        "femaleRange": "",
        "resultType": "Text",
        "parameterOrder": 1,
        "active": true
      }
    ]
  }
];
