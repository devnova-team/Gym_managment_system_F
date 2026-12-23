import TextInputField from "@/shared/components/ui/Forms/TextInputField";
import { FiUser, FiPhone, FiCalendar } from "react-icons/fi";

export const getMemberFields = (t) => [
  {
    id: "name",
    name: "name",
    colSpan: 12,
    component: ({ field, error }) => (
      <TextInputField
        name="name"
        label={t("members.fields.name", "Full Name")}
        placeholder={t("members.namePlaceholder", "Enter member name")}
        value={field.value}
        onChange={field.onChange}
        error={error ? t(error) : undefined}
        leftSection={<FiUser size={16} />}
        required
      />
    ),
  },

  {
    id: "phone",
    name: "phone",
    colSpan: 6,
    component: ({ field, error }) => (
      <TextInputField
        name="phone"
        label={t("members.phone", "Phone Number")}
        placeholder={t("members.phonePlaceholder", "01xxxxxxxxx")}
        value={field.value}
        onChange={field.onChange}
        error={error ? t(error) : undefined}
        leftSection={<FiPhone size={16} />}
        required
      />
    ),
  },

  {
    id: "join_date",
    name: "join_date",
    colSpan: 6,
    component: ({ field, error }) => (
      <TextInputField
        name="join_date"
        type="date"
        label={t("members.joinDate", "Join Date")}
        value={field.value}
        onChange={field.onChange}
        error={error ? t(error) : undefined}
        leftSection={<FiCalendar size={16} />}
        required
      />
    ),
  },
];
