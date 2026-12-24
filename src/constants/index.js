/**
 * Point d'entrée des constantes partagées.
 */

const httpStatus = require("./httpStatus.constant");
const role = require("./role.constant");
const { MEMBER_STATUS } = require("./memberStatus.constant");
const { LOAN_STATUS } = require("./loanStatus.constant");
const { OTP_PURPOSE } = require("./otpPurpose.constant");
const {
  EMAIL_MESSAGES,
  NAME_MESSAGES,
  PAGE_MESSAGES,
  LIMIT_MESSAGES,
  PARTIAL_UPDATE_MESSAGES,
} = require("./commonMessages.constant");
const {
  PASSWORD_REQUIRED_MESSAGES,
  PASSWORD_MESSAGES,
  NEW_PASSWORD_MESSAGES,
  CURRENT_PASSWORD_MESSAGES,
} = require("./authMessages.constant");
const {
  MEMBER_STATUS_ONLY_MESSAGE,
  MEMBER_STATUS_MESSAGES,
  MEMBER_PHONE_MESSAGES,
} = require("./memberMessages.constant");
const {
  BOOK_TITLE_MESSAGES,
  BOOK_AUTHOR_MESSAGES,
  BOOK_COPIES_MESSAGES,
} = require("./bookMessages.constant");
const { LOAN_STATUS_ONLY_MESSAGE } = require("./loanMessages.constant");

module.exports = {
  HTTP_STATUS: httpStatus.HTTP_STATUS,
  ROLE: role.ROLE,
  MEMBER_STATUS,
  LOAN_STATUS,
  OTP_PURPOSE,
  EMAIL_MESSAGES,
  NAME_MESSAGES,
  PAGE_MESSAGES,
  LIMIT_MESSAGES,
  PARTIAL_UPDATE_MESSAGES,
  PASSWORD_REQUIRED_MESSAGES,
  PASSWORD_MESSAGES,
  NEW_PASSWORD_MESSAGES,
  CURRENT_PASSWORD_MESSAGES,
  MEMBER_STATUS_ONLY_MESSAGE,
  MEMBER_STATUS_MESSAGES,
  MEMBER_PHONE_MESSAGES,
  BOOK_TITLE_MESSAGES,
  BOOK_AUTHOR_MESSAGES,
  BOOK_COPIES_MESSAGES,
  LOAN_STATUS_ONLY_MESSAGE,
};
