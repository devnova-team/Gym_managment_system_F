import * as yup from "yup";

export const memberValidationSchema = yup.object({
  name: yup
    .string()
    .trim()
    .required("members.errors.nameRequired")
    .min(3, "members.errors.nameShort"),

  phone: yup
    .string()
    .trim()
    .required("members.errors.phoneRequired")
    .matches(/^01[0125]\d{8}$/, "members.errors.phoneInvalid"),

  join_date: yup
    .string()
    .trim()
    .required("members.errors.joinDateRequired"),
});

export default memberValidationSchema;
