export type ProgrammeLevel = "Diploma" | "Bachelor's" | "Master's" | "PhD"

export const PROGRAMME_LEVELS: readonly ProgrammeLevel[] = [
  "Diploma",
  "Bachelor's",
  "Master's",
  "PhD",
]

export const UMT_FACULTIES = [
  "Faculty of Fisheries Sciences and Aquaculture (FSPA)",
  "Faculty of Food Sciences and Agrotechnology (FSMA)",
  "Faculty of Science and Marine Environment (FSSM)",
  "Faculty of Computer Science and Mathematics (FSKM)",
  "Faculty of Ocean Engineering Technology (FTKK)",
  "Faculty of Maritime Studies (FPM)",
  "Faculty of Business, Economics and Social Development (FPEPS)",
] as const

export type UmtFaculty = (typeof UMT_FACULTIES)[number]

export interface UmtProgramme {
  name: string
  level: ProgrammeLevel
  faculty: UmtFaculty
}

/**
 * Official UMT faculties and programmes sourced from
 * https://www.umt.edu.my/all-programs-at-umt/
 * covering Diploma, Bachelor's, Master's (coursework & research), and PhD.
 */
export const UMT_PROGRAMMES: readonly UmtProgramme[] = [
  // Faculty of Fisheries Sciences and Aquaculture (FSPA)
  {
    name: "Diploma in Fisheries",
    level: "Diploma",
    faculty: "Faculty of Fisheries Sciences and Aquaculture (FSPA)",
  },
  {
    name: "Bachelor of Applied Science (Fisheries) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Fisheries Sciences and Aquaculture (FSPA)",
  },
  {
    name: "Bachelor of Science in Aquaculture with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Fisheries Sciences and Aquaculture (FSPA)",
  },
  {
    name: "Master of Science in Tropical Fisheries",
    level: "Master's",
    faculty: "Faculty of Fisheries Sciences and Aquaculture (FSPA)",
  },
  {
    name: "Master of Science in Aquaculture",
    level: "Master's",
    faculty: "Faculty of Fisheries Sciences and Aquaculture (FSPA)",
  },
  {
    name: "Master of Science (Fisheries)",
    level: "Master's",
    faculty: "Faculty of Fisheries Sciences and Aquaculture (FSPA)",
  },
  {
    name: "Doctor of Philosophy (Fisheries)",
    level: "PhD",
    faculty: "Faculty of Fisheries Sciences and Aquaculture (FSPA)",
  },
  {
    name: "Doctor of Philosophy (Aquaculture)",
    level: "PhD",
    faculty: "Faculty of Fisheries Sciences and Aquaculture (FSPA)",
  },

  // Faculty of Food Sciences and Agrotechnology (FSMA)
  {
    name: "Bachelor of Science Agrotechnology (Crop Science) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Food Sciences and Agrotechnology (FSMA)",
  },
  {
    name: "Bachelor of Food Science (Food Technology) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Food Sciences and Agrotechnology (FSMA)",
  },
  {
    name: "Bachelor of Food Science (Food Service and Nutrition) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Food Sciences and Agrotechnology (FSMA)",
  },
  {
    name: "Bachelor of Agro Processing Technology with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Food Sciences and Agrotechnology (FSMA)",
  },
  {
    name: "Master of Science (Food Processing)",
    level: "Master's",
    faculty: "Faculty of Food Sciences and Agrotechnology (FSMA)",
  },
  {
    name: "Master of Science (Crop and Livestock Production)",
    level: "Master's",
    faculty: "Faculty of Food Sciences and Agrotechnology (FSMA)",
  },
  {
    name: "Doctor of Philosophy (Food Processing)",
    level: "PhD",
    faculty: "Faculty of Food Sciences and Agrotechnology (FSMA)",
  },
  {
    name: "Doctor of Philosophy (Crop and Livestock Production)",
    level: "PhD",
    faculty: "Faculty of Food Sciences and Agrotechnology (FSMA)",
  },

  // Faculty of Science and Marine Environment (FSSM)
  {
    name: "Bachelor of Science (Marine Science) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Bachelor of Science (Marine Biology) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Bachelor of Science (Geoscience Marine) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Bachelor of Science (Biological Sciences) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Bachelor of Science (Chemical Sciences) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Bachelor of Science (Analytical and Environmental Chemistry) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Bachelor of Applied Science Nanophysics with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Bachelor of Applied Science (Biodiversity Conservation and Management) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Master of Science Tropical Marine Environment",
    level: "Master's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Master of Science in Tropical Biodiversity",
    level: "Master's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Master of Statistics in Marine Science",
    level: "Master's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Master of Environmental Forensic",
    level: "Master's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Master of Science (Biology and Related Sciences)",
    level: "Master's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Master of Science (Earth Science)",
    level: "Master's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Master of Science (Physical Science)",
    level: "Master's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Master of Science (Environmental Science)",
    level: "Master's",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Doctor of Philosophy (Biology and Related Sciences)",
    level: "PhD",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Doctor of Philosophy (Earth Science)",
    level: "PhD",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Doctor of Philosophy (Physical Science)",
    level: "PhD",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },
  {
    name: "Doctor of Philosophy (Environmental Science)",
    level: "PhD",
    faculty: "Faculty of Science and Marine Environment (FSSM)",
  },

  // Faculty of Computer Science and Mathematics (FSKM)
  {
    name: "Bachelor of Science (Data Analytics) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Bachelor of Science (Financial Mathematics) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Bachelor of Science (Applied Mathematics) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Bachelor of Computer Science (Software Engineering) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Bachelor of Computer Science with Maritime Informatics with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Bachelor of Computer Science (Mobile Computing) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Master of Information Technology",
    level: "Master's",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Master of Computer Science",
    level: "Master's",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Master of Mathematics",
    level: "Master's",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Master of Science (Computer Science)",
    level: "Master's",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Master of Science (Mathematics)",
    level: "Master's",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Doctor of Philosophy (Computer Science)",
    level: "PhD",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },
  {
    name: "Doctor of Philosophy (Mathematics)",
    level: "PhD",
    faculty: "Faculty of Computer Science and Mathematics (FSKM)",
  },

  // Faculty of Ocean Engineering Technology (FTKK)
  {
    name: "Bachelor of Technology (Environment) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },
  {
    name: "Bachelor of Applied Science (Electronics and Instrumentation) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },
  {
    name: "Bachelor of Applied Science (Maritime Technology) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },
  {
    name: "Bachelor of Mechanical Engineering Technology (Naval Architecture) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },
  {
    name: "Bachelor of Renewable Energy Technology with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },
  {
    name: "Bachelor of Electrical Technology (Energy and Power) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },
  {
    name: "Bachelor of Applied Science (Maritime Technology) with Honours (Dual Degree)",
    level: "Bachelor's",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },
  {
    name: "Bachelor of Science in Occupational Safety and Health with Environmental Technology with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },
  {
    name: "Master of Science (Engineering and Engineering Trade)",
    level: "Master's",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },
  {
    name: "Master of Science (Environmental Protection Technology)",
    level: "Master's",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },
  {
    name: "Doctor of Philosophy (Engineering and Engineering Trade)",
    level: "PhD",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },
  {
    name: "Doctor of Philosophy (Environmental Protection Technology)",
    level: "PhD",
    faculty: "Faculty of Ocean Engineering Technology (FTKK)",
  },

  // Faculty of Maritime Studies (FPM)
  {
    name: "Postgraduate Diploma in Maritime Studies",
    level: "Diploma",
    faculty: "Faculty of Maritime Studies (FPM)",
  },
  {
    name: "Bachelor of Management (Maritime) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Maritime Studies (FPM)",
  },
  {
    name: "Bachelor of Management (Maritime Operation) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Maritime Studies (FPM)",
  },
  {
    name: "Bachelor of Science (Nautical Science and Maritime Transportation) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Maritime Studies (FPM)",
  },
  {
    name: "Master of Science (Maritime Studies)",
    level: "Master's",
    faculty: "Faculty of Maritime Studies (FPM)",
  },
  {
    name: "Master of Science (Transport Services)",
    level: "Master's",
    faculty: "Faculty of Maritime Studies (FPM)",
  },
  {
    name: "Doctor of Philosophy (Transport Services)",
    level: "PhD",
    faculty: "Faculty of Maritime Studies (FPM)",
  },

  // Faculty of Business, Economics and Social Development (FPEPS)
  {
    name: "Bachelor of Economics (Natural Resources) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Bachelor of Counselling with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Bachelor of Finance with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Bachelor of Management (Marketing) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Bachelor of Management (Policy Studies) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Bachelor of Management (Tourism) with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Bachelor of Accounting with Honours",
    level: "Bachelor's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Master of Business Administration (MBA)",
    level: "Master's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Master of Economics",
    level: "Master's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Master of Counselling",
    level: "Master's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Master of Management (Integrated Coastal Zone)",
    level: "Master's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Master of Science (Accounting and Taxation)",
    level: "Master's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Master of Science (Business and Administration)",
    level: "Master's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Master of Science (Economics)",
    level: "Master's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Master of Science (Social and Behavioral Science)",
    level: "Master's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Master of Science (Social Work and Counselling)",
    level: "Master's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Master of Science (Humanities)",
    level: "Master's",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Doctor of Philosophy (Accounting and Taxation)",
    level: "PhD",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Doctor of Philosophy (Business and Administration)",
    level: "PhD",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Doctor of Philosophy (Economics)",
    level: "PhD",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Doctor of Philosophy (Social and Behavioral Science)",
    level: "PhD",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Doctor of Philosophy (Social Work and Counselling)",
    level: "PhD",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
  {
    name: "Doctor of Philosophy (Humanities)",
    level: "PhD",
    faculty: "Faculty of Business, Economics and Social Development (FPEPS)",
  },
] as const

const UMT_FACULTY_SET = new Set<string>(UMT_FACULTIES)
const PROGRAMME_TO_FACULTY = new Map<string, UmtFaculty>(
  UMT_PROGRAMMES.map((program) => [program.name, program.faculty])
)

export function isOfficialUmtFaculty(faculty: string): faculty is UmtFaculty {
  return UMT_FACULTY_SET.has(faculty)
}

export function getFacultyForProgramme(
  programmeName: string
): UmtFaculty | undefined {
  return PROGRAMME_TO_FACULTY.get(programmeName)
}

export function getProgrammesForFaculty(
  faculty?: string | null
): readonly UmtProgramme[] {
  if (faculty && isOfficialUmtFaculty(faculty)) {
    return UMT_PROGRAMMES.filter((program) => program.faculty === faculty)
  }
  return UMT_PROGRAMMES
}
