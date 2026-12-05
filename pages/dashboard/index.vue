<template>
  <!-- Первая загрузка: скелет страницы вместо лоадера -->
  <div v-if="pendingPage" class="col-span-12">
    <agreementListSkeleton :rows="5" />
  </div>

  <!-- v-show, а не v-if: форма фильтра нужна getAgreements() уже при первой загрузке -->
  <div v-show="!pendingPage" class="col-span-12">
    <div class="custom-grid">
      <div class="col-span-12">
        <h1 class="dashboard-title">{{ $t("pages.documents.agreement.list_title") }}</h1>
      </div>

      <div class="col-span-12" v-if="hasAgreements">
        <div class="btn-wrap">
          <button class="btn btn-primary" @click="openModal('create')">
            <i class="pi pi-plus"></i>
            {{ $t("pages.documents.agreement.create") }}
          </button>

          <button @click="showHideAgreementSearchFilter" class="btn btn-light">
            <i class="pi pi-search"></i>
            {{
              searchFilter === true
                ? $t("hide_search_filter")
                : $t("show_search_filter")
            }}
            <span
              v-if="activeFiltersCount > 0"
              class="badge badge-sm badge-primary"
            >
              {{ activeFiltersCount }}
            </span>
          </button>
        </div>
      </div>

      <!-- Блок «Требует действия»: клик по карточке включает быстрый фильтр -->
      <div class="col-span-12" v-if="hasAgreements">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-4">
          <button
            v-for="card in summaryCards"
            :key="card.key"
            type="button"
            class="card p-3 lg:p-4 text-left flex items-center gap-3 lg:gap-4 cursor-pointer transition-shadow"
            :class="actionFilter === card.key && 'ring-2 ring-accent-300'"
            :aria-pressed="actionFilter === card.key"
            @click="toggleActionFilter(card.key)"
          >
            <!-- Иконка на подложке её же цвета -->
            <span class="summary-icon" :class="card.color" aria-hidden="true">
              <i class="pi" :class="card.icon"></i>
            </span>
            <div class="min-w-0">
              <div class="text-2xl font-semibold leading-none">
                {{ summary[card.key] ?? 0 }}
              </div>
              <div class="text-sm text-inactive mt-1">
                {{ card.title }}
              </div>
            </div>
          </button>
        </div>
      </div>

      <!-- Включён быстрый фильтр из блока «Требует действия» — видно и легко снять -->
      <div v-if="actionFilter" class="col-span-12">
        <span class="filter-chip">
          <i class="pi pi-filter" aria-hidden="true"></i>
          {{ actionFilterTitle }}
          <button
            type="button"
            class="filter-chip-remove"
            :aria-label="$t('pages.documents.agreement.quick_filter_off')"
            :title="$t('pages.documents.agreement.quick_filter_off')"
            @click="toggleActionFilter(actionFilter)"
          >
            <i class="pi pi-times"></i>
          </button>
        </span>
      </div>

      <div
        class="col-span-12 lg:col-span-3"
        :class="searchFilter ? 'block' : 'hidden'"
      >
        <stickyBox>
          <div class="card p-5">
            <div class="flex items-center justify-between gap-2 mb-3">
              <h2 class="text-lg mb-0">{{ $t("pages.documents.agreement.search_filter") }}</h2>
              <!-- На телефоне панель над списком — закрыть её прямо здесь -->
              <button
                type="button"
                class="btn btn-light btn-sm lg:hidden"
                :aria-label="$t('hide_search_filter')"
                :title="$t('hide_search_filter')"
                @click="searchFilter = false"
              >
                <i class="pi pi-times"></i>
              </button>
            </div>
            <form @submit.prevent ref="searchFormRef">
              <div class="custom-grid">
                <div class="col-span-12">
                  <div class="form-group-border active">
                    <i class="pi pi-search"></i>
                    <input
                      id="filter-search"
                      type="search"
                      name="search"
                      autocomplete="off"
                      @input="debounceSearch"
                      placeholder=" "
                    />
                    <label for="filter-search">{{
                      $t("pages.documents.agreement.search_query")
                    }}</label>
                  </div>
                </div>

                <div class="col-span-12">
                  <div class="form-group-border select active label-active">
                    <i class="pi pi-file"></i>
                    <select id="filter-agreement-status" name="agreement_status_id" @change="applyFilter">
                      <option value="">
                        {{ $t("pages.documents.agreement.any_status") }}
                      </option>
                      <option
                        v-for="status in documentStatuses"
                        :key="status.status_type_id"
                        :value="status.status_type_id"
                      >
                        {{ status.status_type_name }}
                      </option>
                    </select>
                    <label for="filter-agreement-status">{{ $t("pages.documents.agreement.status") }}</label>
                  </div>
                </div>

                <div class="col-span-12">
                  <div class="form-group-border select active label-active">
                    <i class="pi pi-file"></i>
                    <select id="filter-contract-status" name="contract_status_id" @change="applyFilter">
                      <option value="">
                        {{ $t("pages.documents.agreement.any_status") }}
                      </option>
                      <option
                        v-for="status in documentStatuses"
                        :key="status.status_type_id"
                        :value="status.status_type_id"
                      >
                        {{ status.status_type_name }}
                      </option>
                    </select>
                    <label for="filter-contract-status">{{ $t("pages.documents.contract.status") }}</label>
                  </div>
                </div>

                <div class="col-span-12">
                  <div class="form-group-border active">
                    <i class="pi pi-calendar"></i>
                    <!-- «С» не позже «по» и наоборот -->
                    <input
                      id="filter-date-from"
                      v-model="dateFrom"
                      type="date"
                      name="created_at_from"
                      :max="dateTo || null"
                      @change="applyFilter"
                      placeholder=" "
                    />
                    <label for="filter-date-from">{{ $t("created_at_from") }}</label>
                  </div>
                </div>

                <div class="col-span-12">
                  <div class="form-group-border active">
                    <i class="pi pi-calendar"></i>
                    <input
                      id="filter-date-to"
                      v-model="dateTo"
                      type="date"
                      name="created_at_to"
                      :min="dateFrom || null"
                      @change="applyFilter"
                      placeholder=" "
                    />
                    <label for="filter-date-to">{{ $t("created_at_to") }}</label>
                  </div>
                </div>

                <roleProvider :roles="[1]">
                  <div class="col-span-12">
                    <label class="custom-radio-checkbox">
                      <input
                        type="checkbox"
                        @change="applyFilter"
                        name="show_all_agreements"
                      />
                      <span>{{
                        $t("pages.documents.agreement.show_all")
                      }}</span>
                    </label>
                  </div>
                </roleProvider>

                <div class="col-span-12">
                  <div class="btn-wrap">
                    <button
                      type="button"
                      class="btn btn-sm btn-outline-primary"
                      @click="resetAgreementSearchFilter"
                    >
                      <i class="pi pi-undo"></i>
                      {{ $t("reset_search_filter") }}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </stickyBox>
      </div>

      <div class="col-span-12" :class="searchFilter && 'lg:col-span-9'">
        <!-- Во время загрузки показываем заглушки даже при пустом прошлом результате -->
        <template v-if="agreements.data?.length > 0 || pending">
          <!-- Два статуса в списке: сначала подписывают договор медиации, затем соглашение -->
          <!-- Отступ — на обёртке: .field-hint обнуляет margin-bottom, а подпись поля
               сортировки ниже выступает над рамкой и наезжала бы на текст -->
          <div class="mb-5">
            <p class="field-hint">
              <i class="pi pi-info-circle" aria-hidden="true"></i>
              {{ $t("pages.documents.agreement.status_hint") }}
            </p>
          </div>

          <!-- Мобильная сортировка: на телефоне нет заголовков таблицы -->
          <div class="md:hidden flex gap-2 mb-3">
            <div class="form-group-border select active label-active flex-1">
              <i class="pi pi-sort-alt"></i>
              <select v-model="sortKey" @change="getAgreements()">
                <option
                  v-for="head in agreementsTableHeads"
                  :key="head.keyName"
                  :value="head.keyName"
                >
                  {{ head.title }}
                </option>
              </select>
              <label>{{ $t("sort_by") }}</label>
            </div>
            <button
              type="button"
              class="btn btn-light"
              :title="sortDirection === 'asc' ? $t('sort_asc') : $t('sort_desc')"
              :aria-label="
                sortDirection === 'asc' ? $t('sort_asc') : $t('sort_desc')
              "
              @click="toggleSortDirection"
            >
              <i
                class="pi"
                :class="
                  sortDirection === 'asc'
                    ? 'pi-sort-amount-up-alt'
                    : 'pi-sort-amount-down'
                "
              ></i>
            </button>
          </div>

          <!-- Мобильный список карточек -->
          <div
            class="md:hidden relative flex flex-col gap-2 rounded-xl"
            :aria-busy="pending ? 'true' : null"
          >
            <template v-if="pending">
              <agreementCardSkeleton v-for="n in skeletonRows" :key="n" />
            </template>
            <button
              v-else
              v-for="agreement in agreements.data"
              :key="agreement.uuid"
              type="button"
              class="card p-4 text-left w-full flex flex-col gap-3"
              @click="getAgreement(agreement.uuid)"
            >
              <div class="flex justify-between items-start gap-3">
                <span class="min-w-0 flex flex-col items-start gap-1">
                  <b class="break-words">
                    {{
                      agreement.template_name || agreement.agreement_type_name
                    }}
                  </b>
                  <span v-if="Number(agreement.needs_my_signature)" class="needs-sign-badge">
                    <i class="pi pi-pen-to-square" aria-hidden="true"></i>
                    {{ $t("pages.documents.agreement.needs_my_signature") }}
                  </span>
                </span>
                <span
                  class="text-xs text-inactive whitespace-nowrap pt-0.5"
                  :title="formatDate(agreement.created_at)"
                >
                  {{ formatDay(agreement.created_at) }}
                </span>
              </div>

              <div class="flex gap-x-2 items-center text-sm">
                <userAvatar
                  :padding="0.5"
                  :className="'w-6 h-6'"
                  :user="{
                    last_name: agreement.initiator_last_name,
                    first_name: agreement.initiator_first_name,
                    avatar: agreement.initiator_avatar,
                  }"
                />
                <span class="min-w-0 truncate">
                  {{ agreement.initiator_last_name }}
                  {{ agreement.initiator_first_name }}
                </span>
              </div>

              <div class="grid grid-cols-2 gap-3 text-sm">
                <div class="min-w-0">
                  <div class="text-xs text-inactive mb-1">
                    {{ $t("pages.documents.contract.status") }}
                  </div>
                  <span
                    v-if="agreement.contract_status_name"
                    class="status-badge"
                    :class="agreement.contract_status_color"
                  >
                    {{ agreement.contract_status_name }}
                  </span>
                </div>
                <div class="min-w-0">
                  <div class="text-xs text-inactive mb-1">
                    {{ $t("pages.documents.agreement.status") }}
                  </div>
                  <span
                    v-if="agreement.agreement_status_name"
                    class="status-badge"
                    :class="agreement.agreement_status_color"
                  >
                    {{ agreement.agreement_status_name }}
                  </span>
                </div>
              </div>
            </button>
          </div>

          <!-- Таблица для планшета и десктопа -->
          <div class="hidden md:block">
          <div class="table table-striped table-sm selectable">
            <table ref="tableRef" :aria-busy="pending ? 'true' : null">
              <thead>
                <tr>
                  <sortTableHead
                    v-for="(head, index) in agreementsTableHeads"
                    :key="index"
                    :title="head.title"
                    :keyName="head.keyName"
                    :sortKey="sortKey"
                    :sortDirection="sortDirection"
                    :sortType="head.sortType"
                    :sortHandler="debounceAgreements"
                    @update:sortKey="sortKey = $event"
                    @update:sortDirection="sortDirection = $event"
                  />
                </tr>
              </thead>

              <tbody>
                <template v-if="pending">
                  <agreementRowSkeleton v-for="n in skeletonRows" :key="n" />
                </template>
                <tr
                  v-else
                  v-for="agreement in agreements.data"
                  :key="agreement.uuid"
                  tabindex="0"
                  @click="getAgreement(agreement.uuid)"
                  @keydown.enter.prevent="getAgreement(agreement.uuid)"
                  @keydown.space.prevent="getAgreement(agreement.uuid)"
                >
                  <td>
                    <div class="flex flex-col items-start gap-1">
                      <b>{{
                        agreement.template_name || agreement.agreement_type_name
                      }}</b>
                      <span v-if="Number(agreement.needs_my_signature)" class="needs-sign-badge">
                        <i class="pi pi-pen-to-square" aria-hidden="true"></i>
                        {{ $t("pages.documents.agreement.needs_my_signature") }}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div class="flex gap-x-2 items-center">
                      <userAvatar
                        :padding="0.5"
                        :className="'w-6 h-6'"
                        :user="{
                          last_name: agreement.initiator_last_name,
                          first_name: agreement.initiator_first_name,
                          avatar: agreement.initiator_avatar,
                        }"
                      />
                      {{ agreement.initiator_last_name }}
                      {{ agreement.initiator_first_name }}
                    </div>
                  </td>
                  <td>
                    <span
                      v-if="agreement.contract_status_name"
                      class="status-badge"
                      :class="agreement.contract_status_color"
                    >
                      {{ agreement.contract_status_name }}
                    </span>
                  </td>
                  <td>
                    <span
                      v-if="agreement.agreement_status_name"
                      class="status-badge"
                      :class="agreement.agreement_status_color"
                    >
                      {{ agreement.agreement_status_name }}
                    </span>
                  </td>
                  <td :title="formatDate(agreement.created_at)">
                    {{ formatDay(agreement.created_at) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          </div>
          <div v-if="agreements.data?.length > 0" class="btn-wrap mt-4">
            <pagination
              :items="agreements"
              :setItems="getAgreements"
              :onSelect="(count) => (perPage = count)"
            />
          </div>
        </template>
        <alert v-else :className="'light'">
          <div v-if="hasAgreements" class="flex flex-wrap items-center justify-between gap-3">
            <p class="mb-0">
              {{ $t("nothing_was_found_for_your_query") }}
            </p>
            <button type="button" class="btn btn-sm btn-outline-primary" @click="resetAllFilters">
              <i class="pi pi-filter-slash"></i>
              {{ $t("reset_search_filter") }}
            </button>
          </div>

          <div v-else class="flex flex-col gap-y-3 items-center py-8 px-4">
            <img
              width="120"
              src="~/public/img/document.svg"
              alt=""
              aria-hidden="true"
            />

            <h3 class="mb-0">
              {{
                authUser?.first_name
                  ? $t("welcome_user", { name: authUser.first_name })
                  : $t("welcome")
              }}
            </h3>
            <p class="text-inactive mb-0">
              {{ $t("pages.documents.agreement.empty.title") }}
            </p>

            <button
              class="btn btn-primary"
              type="button"
              @click="openModal('create')"
            >
              <i class="pi pi-plus"></i>
              {{ $t("pages.documents.agreement.create") }}
            </button>
          </div>
        </alert>
      </div>
    </div>
  </div>

  <modal
    :show="agreementModalIsVisible"
    :onClose="() => closeModal()"
    :loaderOpacityFull="true"
    :className="'modal-6xl modal-body-static'"
    :showLoader="pendingModal"
    :showPendingText="true"
    :closeOnClickSelf="false"
  >
    <template v-slot:header_content>
      <div class="min-w-0">
        <h4 class="mb-1">
          {{
            currentAgreement
              ? currentAgreement.agreement.template_name ||
                currentAgreement.agreement.agreement_type_name
              : ""
          }}
        </h4>
        <!-- Дата и ход подписания обоих документов -->
        <p v-if="currentAgreement" class="doc-meta !mb-3">
          <span>{{ formatDay(currentAgreement.agreement.created_at) }}</span>
          <template v-for="item in signingSummary" :key="item.key">
            <span aria-hidden="true">·</span>
            <span :class="item.className">{{ item.label }}</span>
          </template>
        </p>
      </div>
    </template>
    <template v-slot:body_content>
      <template v-if="currentAgreement">
        <div class="custom-grid">
          <!-- Заголовок окна и вкладки всегда видны, прокручивается содержимое вкладки -->
          <tabs
            :tabs="tabs_data"
            :activeTabIndex="agreementTabIndex"
            :showTabHeader="true"
            scrollMaxHeight="80vh"
            @update:activeTabIndex="agreementTabIndex = $event"
          />
        </div>
      </template>
      <template v-else>
        <div class="p-8"></div>
      </template>
    </template>
  </modal>

  <modal
    :show="modalIsVisible"
    :onClose="() => requestCloseEditModal()"
    :loaderOpacityFull="true"
    :className="modalClass"
    :showLoader="pendingModal"
    :showPendingText="true"
    :closeOnClickSelf="false"
  >
    <template v-slot:header_content>
      <h4>
        {{ mode ? $t("pages.documents.agreement." + mode + "_alt") : "" }}
      </h4>
    </template>
    <template v-if="docData" v-slot:body_content>
      <steps v-if="canEdit" :currentStep="currentStep" :steps="documentSteps">
        <scrollFadeContainer
          ref="modalScrollBox"
          :maxHeight="'max(240px, calc(80vh - 230px))'"
          :fadeSize="40"
        >
          <!-- Любой ввод отмечает форму изменённой — закрытие спросит подтверждение -->
          <form
            id="agreement-wizard-form"
            ref="wizardForm"
            class="mt-2"
            @submit.prevent="saveAgreement"
            @input="editDirty = true"
            @change="editDirty = true"
          >
            <div
              v-for="(step, index) in documentSteps"
              :key="index"
              :class="currentStep === index + 1 ? 'block' : 'hidden'"
            >
              <component
                v-if="step.component"
                :is="step.component"
                v-bind="step.props"
              ></component>
            </div>
          </form>
        </scrollFadeContainer>

        <!-- Кнопки мастера — под прокруткой, всегда видны целиком
             (внутри неё нижнее затухание скрывало «Сохранить», пока не долистаешь до конца) -->
        <div class="wizard-footer">
          <button
            v-if="currentStep > 1"
            class="btn btn-light"
            @click="backToStep(currentStep - 1)"
            type="button"
          >
            <i class="pi pi-arrow-left"></i>
            {{ $t("back") }}
          </button>

          <button class="btn btn-primary" type="submit" form="agreement-wizard-form">
            <template v-if="currentStep !== documentSteps.length">
              <i class="pi pi-arrow-right"></i>
              {{ $t("continue") }}
            </template>
            <template v-else>
              <i class="pi pi-check"></i>
              {{ $t("save") }}
            </template>
          </button>
        </div>
      </steps>

      <template v-else>
        <p class="font-medium">
          {{ $t("pages.documents.agreement.permissions.title") }}
        </p>

        <ol>
          <li>{{ $t("pages.documents.agreement.permissions.initiator") }};</li>
          <li>
            {{ $t("pages.documents.agreement.permissions.signed_by_all") }}.
          </li>
        </ol>
      </template>
    </template>
  </modal>

  <modal
    :show="signModalIsViisible"
    :onClose="() => closeSignModal()"
    :loaderOpacityFull="true"
    :className="'modal-xl'"
    :showLoader="pendingModal"
    :showPendingText="true"
    :closeOnClickSelf="false"
  >
    <template v-slot:header_content>
      <h4>
        {{ $t("pages.documents.agreement.sign") }}
      </h4>
    </template>
    <template v-if="currentAgreement" v-slot:body_content>
      <signButtons
        :mode="'documents'"
        :signError="signError"
        :signQR="signQR"
        :signWithNCALayer="signWithNCALayer"
        :getQR="getQR"
        :clearQR="clearQR"
        :retry="retrySign"
        :document="currentAgreement"
        :docMode="docMode"
      />
    </template>
  </modal>

  <modal
    :show="verifySignModalIsViisible"
    :onClose="() => closeVerifySignModal()"
    :loaderOpacityFull="true"
    :className="'modal-xl'"
    :showLoader="pendingModal"
    :showPendingText="true"
    :closeOnClickSelf="true"
  >
    <template v-slot:header_content>
      <h4>
        {{ $t("pages.documents.sign.verify.title_alt") }}
      </h4>
    </template>
    <template v-if="currentAgreement" v-slot:body_content>
      <div class="custom-grid">
        <stepName :num="1" :title="$t('pages.documents.sign.verify.step_1')" />

        <div class="col-span-12">
          <button class="btn btn-primary btn-sm" @click="getCmsFile()">
            <i class="pi pi-download"></i>
            {{ $t("pages.documents.sign.verify.download_file") }}
          </button>
        </div>

        <stepName
          :num="2"
          :title="
            $t('pages.documents.sign.verify.step_2', {
              site: 'https://ezsigner.kz',
            })
          "
        />
        <div class="col-span-12">
          <a
            class="btn btn-primary btn-sm"
            href="https://ezsigner.kz/#!/checkCMS"
            target="_blank"
            rel="noopener noreferrer"
          >
            <i class="pi pi-external-link"></i>
            {{ $t("pages.documents.sign.verify.open_site") }}
          </a>
        </div>

        <stepName :num="3" :title="$t('pages.documents.sign.verify.step_3')" />

        <div class="col-span-12">
          <p class="field-hint">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            {{ $t("pages.documents.sign.verify.step_3_hint") }}
          </p>
        </div>

        <div class="col-span-12">
          <div class="btn-wrap justify-end mt-2">
            <button class="btn btn-light" @click="closeVerifySignModal()">
              <i class="pi pi-arrow-left"></i>
              {{ $t("pages.documents.sign.verify.back_to_document") }}
            </button>
          </div>
        </div>
      </div>
    </template>
  </modal>

  <modal
    :show="tableModalIsVisible"
    :onClose="() => (tableModalIsVisible = false)"
    :loaderOpacityFull="true"
    :className="'modal-lg'"
    :showLoader="false"
    :showPendingText="false"
    :closeOnClickSelf="false"
  >
    <template v-slot:header_content>
      <h4>
        {{ $t("table.add") }}
      </h4>
    </template>
    <template v-slot:body_content>
      <tabs :tabs="table_tabs_data" :activeTabIndex="0" :showTabHeader="true" />
    </template>
  </modal>

  <modal
    :show="deleteTableModalIsVisible"
    :onClose="() => (deleteTableModalIsVisible = false)"
    :loaderOpacityFull="true"
    :className="'modal-lg'"
    :showLoader="false"
    :showPendingText="false"
    :closeOnClickSelf="true"
  >
    <template v-slot:header_content>
      <h4>
        {{ $t("table.delete.title_alt") }}
      </h4>
    </template>
    <template v-slot:body_content>
      <p>{{ $t("table.delete.confirm") }}</p>
      <!-- Отмена первой, удаление — явной надписью -->
      <div class="btn-wrap justify-end mt-4">
        <button
          type="button"
          class="btn btn-light"
          @click="deleteTableModalIsVisible = false"
        >
          {{ $t("cancel") }}
        </button>
        <button type="button" class="btn btn-danger" @click="deleteTableConfirm()">
          <i class="pi pi-trash"></i>
          {{ $t("table.delete.submit") }}
        </button>
      </div>
    </template>
  </modal>
  <!-- Редактирование сбросит уже поставленные подписи -->
  <modal
    :show="editResetConfirmVisible"
    :onClose="() => (editResetConfirmVisible = false)"
    :className="'modal-lg'"
    :showLoader="false"
    :showPendingText="false"
    :closeOnClickSelf="true"
  >
    <template v-slot:header_content>
      <h4>{{ $t("pages.documents.tab.edit_reset.title") }}</h4>
    </template>
    <template v-slot:body_content>
      <p>{{ $t("pages.documents.tab.edit_reset.text") }}</p>
      <ul class="edit-reset-list">
        <li v-for="item in signaturesLostOnEdit" :key="item.key">
          <b>{{ item.title }}:</b> {{ item.names.join(", ") }}
        </li>
      </ul>
      <p class="text-inactive text-sm">{{ $t("pages.documents.tab.edit_reset.hint") }}</p>
      <div class="btn-wrap justify-end mt-4">
        <button type="button" class="btn btn-light" @click="editResetConfirmVisible = false">
          {{ $t("cancel") }}
        </button>
        <button type="button" class="btn btn-outline-danger" @click="confirmEditReset">
          <i class="pi pi-pencil"></i>
          {{ $t("pages.documents.tab.edit_reset.confirm") }}
        </button>
      </div>
    </template>
  </modal>

  <!-- Закрытие мастера с несохранёнными изменениями -->
  <modal
    :show="closeConfirmVisible"
    :onClose="() => (closeConfirmVisible = false)"
    :className="'modal-lg'"
    :showLoader="false"
    :showPendingText="false"
    :closeOnClickSelf="true"
  >
    <template v-slot:header_content>
      <h4>{{ $t("pages.documents.agreement.close_confirm.title") }}</h4>
    </template>
    <template v-slot:body_content>
      <p>{{ $t("pages.documents.agreement.close_confirm.text") }}</p>
      <div class="btn-wrap justify-end mt-4">
        <button type="button" class="btn btn-primary" @click="closeConfirmVisible = false">
          {{ $t("pages.documents.agreement.close_confirm.keep") }}
        </button>
        <button type="button" class="btn btn-outline-danger" @click="confirmCloseEditModal">
          <i class="pi pi-times"></i>
          {{ $t("pages.documents.agreement.close_confirm.discard") }}
        </button>
      </div>
    </template>
  </modal>
</template>

<script setup>
import { defu } from "defu";
import roleProvider from "../../components/ui/roleProvider.vue";
import modal from "@/components/ui/modal.vue";
import scrollFadeContainer from "../../components/ui/scrollFadeContainer.vue";
import documentTab from "../../components/documents/tabs/documentTab.vue";
import tabs from "../../components/ui/tabs.vue";
import agreementListSkeleton from "../../components/documents/agreementListSkeleton.vue";
import agreementRowSkeleton from "../../components/documents/agreementRowSkeleton.vue";
import agreementCardSkeleton from "../../components/documents/agreementCardSkeleton.vue";
import alert from "../../components/ui/alert.vue";
import steps from "@/components/ui/steps.vue";
import stepName from "../../components/ui/stepName.vue";
import stickyBox from "../../components/ui/stickyBox.vue";
import pagination from "../../components/ui/pagination.vue";
import sortTableHead from "../../components/ui/sortTableHead.vue";
import userAvatar from "../../components/ui/userAvatar.vue";
import signButtons from "../../components/sign/signButtons.vue";
import custom from "../../components/table/custom.vue";
import graphic from "../../components/table/graphic.vue";
import { debounceHandler } from "../../utils/debounceHandler";

import partiesForm from "../../components/documents/partiesForm.vue";
import contractForm from "../../components/documents/contractForm.vue";
import agreementForm from "../../components/documents/agreementForm.vue";
import selectMediator from "../../components/documents/selectMediator.vue";
import previewAgreement from "../../components/documents/previewAgreement.vue";
import { useRoute, useRouter } from "nuxt/app";

import { NCALayerClient } from "ncalayer-js-client";
import { connectNCALayer } from "../../utils/ncaLayer";

import { createDataCollection, MAX_PARTIES } from "../../utils/partyFormData";

const router = useRouter();
const route = useRoute();
const config = useRuntimeConfig();
const { t, localeProperties } = useI18n();
const { $axiosPlugin } = useNuxtApp();
const authUser = useSanctumUser();

const canEdit = ref(true);
const docData = ref(null);
const mode = ref(null);
const docMode = ref(null);
const errors = ref([]);
const modalIsVisible = ref(false);
const signModalIsViisible = ref(false);
const verifySignModalIsViisible = ref(false);
const agreementModalIsVisible = ref(false);
const pending = ref(false);
const pendingModal = ref(false);
const pendingPage = ref(true);

// Сколько строк-заглушек показывать при загрузке: как в текущем списке, от 3 до 10
const skeletonRows = computed(() =>
  Math.min(Math.max(agreements.value?.data?.length || 0, 3), 10),
);
const modalClass = ref("modal-lg");
const searchFormRef = ref(null);
const searchFilter = ref(false);
const perPage = ref(10);
const agreements = ref([]);
// Есть ли у пользователя соглашения вообще (без учёта фильтра)
const hasAgreements = ref(false);
// Количество заполненных полей фильтра (показывается на кнопке фильтра)
const activeFiltersCount = ref(0);
const documentStatuses = ref([]);

// Блок «Требует действия»
const summary = ref({
  awaiting_my_signature: 0,
  awaiting_others: 0,
  completed: 0,
});
const actionFilter = ref(null);

const summaryCards = computed(() => [
  {
    key: "awaiting_my_signature",
    title: t("pages.documents.agreement.summary.awaiting_my_signature"),
    icon: "pi-pen-to-square",
    color:
      summary.value.awaiting_my_signature > 0 ? "text-warning" : "text-inactive",
  },
  {
    key: "awaiting_others",
    title: t("pages.documents.agreement.summary.awaiting_others"),
    icon: "pi-clock",
    color: "text-corp",
  },
  {
    key: "completed",
    title: t("pages.documents.agreement.summary.completed"),
    icon: "pi-check-circle",
    color: "text-success",
  },
]);

// Дата в языке интерфейса, а не браузера
const formatDate = (value) =>
  new Date(value).toLocaleString(localeProperties.value.code, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

// Только дата — для списка; полная дата со временем — в подсказке
const formatDay = (value) =>
  value
    ? new Date(value).toLocaleDateString(localeProperties.value.code, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      })
    : "";

const actionFilterTitle = computed(
  () => summaryCards.value.find((card) => card.key === actionFilter.value)?.title || "",
);

// Даты фильтра — чтобы «с» не было позже «по»
const dateFrom = ref("");
const dateTo = ref("");

// Переключение направления сортировки (кнопка в мобильной версии)
const toggleSortDirection = () => {
  sortDirection.value = sortDirection.value === "asc" ? "desc" : "asc";
  getAgreements();
};

/* ---------- Состояние в адресе: открытое соглашение, быстрый фильтр, сортировка ---------- */

// ?open=uuid — ссылкой можно поделиться, «Назад» в браузере закрывает окно,
// после обновления страницы соглашение откроется снова
const queryWith = (changes) => {
  const query = { ...route.query, ...changes };
  Object.keys(query).forEach((key) => {
    if (query[key] === null || query[key] === undefined || query[key] === "") delete query[key];
  });
  return query;
};

// Фильтр и сортировка — без новых записей в истории
const syncListQuery = () => {
  const defaultSort = sortKey.value === "agreements.created_at" && sortDirection.value === "desc";

  router.replace({
    query: queryWith({
      filter: actionFilter.value,
      sort: defaultSort ? null : sortKey.value,
      dir: defaultSort ? null : sortDirection.value,
    }),
  });
};

const readListQuery = () => {
  const filter = route.query.filter;
  if (["awaiting_my_signature", "awaiting_others", "completed"].includes(filter)) {
    actionFilter.value = filter;
  }

  const sort = route.query.sort;
  if (typeof sort === "string" && agreementsTableHeads.value.some((head) => head.keyName === sort)) {
    sortKey.value = sort;
    sortDirection.value = route.query.dir === "asc" ? "asc" : "desc";
  }
};

// Окно соглашения открыто нами (push) — закрытие крестиком возвращает историю назад
let openPushed = false;

const pushOpenQuery = (uuid) => {
  if (route.query.open === uuid) return;
  openPushed = true;
  router.push({ query: queryWith({ open: uuid }) });
};

const dropOpenQuery = () => {
  if (!route.query.open) return;

  if (openPushed) {
    openPushed = false;
    router.back();
  } else {
    router.replace({ query: queryWith({ open: null }) });
  }
};

// «Назад» в браузере убрал ?open= — закрываем окна соглашения
watch(
  () => route.query.open,
  (open, previous) => {
    if (open || !previous) return;
    openPushed = false;

    if (modalIsVisible.value && editDirty.value) {
      // Несохранённые правки: возвращаем адрес и спрашиваем
      openPushed = true;
      router.push({ query: queryWith({ open: previous }) });
      closeConfirmVisible.value = true;
      return;
    }

    if (agreementModalIsVisible.value || modalIsVisible.value || signModalIsViisible.value || verifySignModalIsViisible.value) {
      signModalIsViisible.value = false;
      verifySignModalIsViisible.value = false;
      closeModal({ keepQuery: true });
    }
  },
);

// Повторный клик по активной карточке снимает быстрый фильтр
const toggleActionFilter = (key) => {
  actionFilter.value = actionFilter.value === key ? null : key;
  getAgreements();
};
const currentAgreement = ref(null);
const locations = ref([]);
const legalForms = ref([]);
const posts = ref([]);
const attorneyTypes = ref([]);
const agreementTypes = ref([]);
const banks = ref([]);
const colors = ref([]);
const mediators = ref([]);

const signQR = ref(null);
const ncaLayer = ref(null);
const signError = ref(null);

const sortKey = ref("agreements.created_at"); // Ключ сортировки
const sortDirection = ref("desc"); // Направление сортировки: сначала новые

const modalScrollBox = ref(null);

// Пункты соглашения: типовые по языкам ({ ru: [...], kk: [...] }) и редактируемая копия
const agreementTypicalPoints = ref({});
const points = ref([]); // Копия для мутации и отправки на бэкенд

// Превью шапки соглашения по языкам (сервер отдаёт на шаге 2),
// в форму передаётся превью на выбранном языке соглашения
const previewDocuments = ref({});
const previewDocument = computed(
  () =>
    previewDocuments.value[docData.value?.agreement_lang] ||
    previewDocuments.value.ru ||
    "",
);

// То же для шапки договора медиации — на выбранном языке договора
const contractPreviewDocuments = ref({});
const contractPreviewDocument = computed(
  () =>
    contractPreviewDocuments.value[docData.value?.contract_lang] ||
    contractPreviewDocuments.value.ru ||
    "",
);

const myTemplates = ref([]);

// Пункты договора медиации: типовые по языкам ({ ru: [...], kk: [...] }) и редактируемая копия
const contractTypicalPoints = ref({});
const contractPoints = ref([]);
const myContractTemplates = ref([]);

// Глубокая копия без реактивных прокси, чтобы правки в форме
// не меняли оригинал (типовые пункты или открытое соглашение)
const clonePlain = (value) => JSON.parse(JSON.stringify(value ?? null));

// Языки, на которых может быть составлен документ (соглашение, договор);
// по умолчанию — язык интерфейса
const DOCUMENT_LANGS = ["ru", "kk"];
const defaultDocumentLang = () =>
  DOCUMENT_LANGS.includes(localeProperties.value.code)
    ? localeProperties.value.code
    : "ru";
const documentLangOr = (lang) => (DOCUMENT_LANGS.includes(lang) ? lang : "ru");

// Копия типовых пунктов на нужном языке (если перевода нет — русские)
const typicalPointsFor = (map, lang) =>
  clonePlain(map[lang]?.length ? map[lang] : map.ru || []);

const typicalContractPoints = (lang = defaultDocumentLang()) =>
  typicalPointsFor(contractTypicalPoints.value, lang);

const typicalAgreementPoints = (lang = defaultDocumentLang()) =>
  typicalPointsFor(agreementTypicalPoints.value, lang);

// Сюда будет сохраняться ссылка на редактор, в который кликнули
const activeEditor = ref(null);

// Делимся этой переменной и функцией её изменения со всеми подкомпонентами внизу
provide("activeEditorContext", {
  activeEditor,
  setActiveEditor: (editorInstance) => {
    activeEditor.value = editorInstance;
  },
});

const tableModalIsVisible = ref(false);
const deleteTableModalIsVisible = ref(false);

const openTableModal = () => {
  tableModalIsVisible.value = true;
};

const closeTableModal = () => {
  tableModalIsVisible.value = false;
};

const openDeleteTableModal = () => {
  deleteTableModalIsVisible.value = true;
};

const deleteTableConfirm = () => {
  activeEditor.value?.chain().focus().deleteTable().run();
  deleteTableModalIsVisible.value = false;
};

provide("openTableModal", openTableModal);
provide("closeTableModal", closeTableModal);
provide("openDeleteTableModal", openDeleteTableModal);

const table_tabs_data = computed(() => [
  {
    name: "custom",
    title: t("table.custom.title"),
    icon: "pi pi-table",
    component: custom,
    props: {},
  },
  {
    name: "repayment_schedule",
    title: t("table.repayment_schedule.title"),
    icon: "pi pi-calendar",
    component: graphic,
    props: {},
  },
]);

useHead({
  title: () => t("pages.dashboard.title"),
  meta: [{ name: "description", content: () => t("site.description") }],
});

definePageMeta({
  layout: "dashboard",
  middleware: ["sanctum:auth"],
});

const partyFormData = {
  last_name: null,
  first_name: null,
  given_name: null,
  iin: null,

  data: createDataCollection(),
};

const createParty = () => structuredClone(partyFormData);

const createDocData = () => ({
  agreement_parties: [createParty(), createParty()],
  mediator_id: null,
  agreement_type_id: null,
  custom_template: {
    id: null,
    new: false,
    save: false,
    as_new: false,
    name: null,
  },
  agreement_data: {},
  contract_data: {
    prepayment: null,
    award: null,
  },
  // Шаблон договора: id выбранного шаблона пользователя (null — типовой договор)
  contract_template: {
    id: null,
    save: false,
    // Сохранить как новый шаблон, а не изменения в выбранном
    as_new: false,
    name: null,
  },
  // Язык договора (шапка, подписи и суммы прописью в PDF)
  contract_lang: defaultDocumentLang(),
  // Язык соглашения (шапка, текст и подписи в PDF)
  agreement_lang: defaultDocumentLang(),
});

// Добавлять стороны (больше двух) могут только пользователи с несколькими ролями — так задумано
const canAddParty = computed(() => (authUser.value?.roles?.length || 0) > 1);

const addParty = async () => {
  if (!canAddParty.value || docData.value.agreement_parties.length >= MAX_PARTIES) return;

  docData.value.agreement_parties.push(createParty());
  // Ждём, пока новая сторона появится в DOM, и прокручиваем к ней
  await nextTick();
  modalScrollBox.value?.scrollToBottom(true);
};

// Соглашение подписано всеми сторонами — редактирование запрещено
// (сохранение сбросило бы подписи; сервер тоже это проверяет)
const agreementFullySigned = computed(() => {
  const parties = currentAgreement.value?.agreement?.parties || [];
  return parties.length > 0 && parties.every((p) => !!p.sigex_sign_id);
});

// При редактировании: договор подписан хотя бы одной стороной — он сохраняется
// без изменений (текст, суммы, стороны, медиатор). Сервер проверяет то же самое.
const contractLocked = computed(
  () =>
    mode.value === "edit" &&
    !!currentAgreement.value?.contract?.parties?.some((p) => !!p.sigex_sign_id),
);

provide("contractLocked", contractLocked);

// Открытая вкладка карточки (соглашение / договор). Сохраняется при перезагрузке
// того же соглашения (например, после подписи), сбрасывается при открытии другого.
const agreementTabIndex = ref(0);
const lastAgreementUuid = ref(null);

// Прогресс подписания документа для бейджа на вкладке: «1/3»,
// зелёный — подписали все, жёлтый — часть, серый — пока никто
const signingBadge = (document) => {
  const parties = document?.parties || [];
  const total = parties.length;

  if (!total) return {};

  const signed = parties.filter((p) => !!p.sigex_sign_id).length;

  return {
    badge: `${signed}/${total}`,
    badgeClass:
      signed === total ? "text-success" : signed > 0 ? "text-warning" : "text-inactive",
    badgeLabel: t("pages.documents.signed_progress", { signed, total }),
  };
};

const isInitiator = computed(
  () => authUser.value?.user_id === currentAgreement.value?.agreement?.initiator_id,
);

const allSigned = (document) => {
  const parties = document?.parties || [];
  return parties.length > 0 && parties.every((p) => !!p.sigex_sign_id);
};

const contractFullySigned = computed(() => allSigned(currentAgreement.value?.contract));

// Виден ли текст документа: инициатор, администратор или подписант (сторона или её представитель).
// Нет — на вкладке замок, внутри пояснение вместо PDF (сервер проверяет то же самое)
const isAdmin = computed(() =>
  (authUser.value?.roles || []).some((role) =>
    ["super_admin", "admin"].includes(role?.role_type_slug),
  ),
);

const canViewDocument = (document) => {
  if (isInitiator.value || isAdmin.value) return true;

  const iin = authUser.value?.iin;
  return (document?.parties || []).some(
    (p) => p.iin === iin || (p.data?.attorney?.includes === true && p.data.attorney.person?.iin === iin),
  );
};

/* ---------- Редактирование сбрасывает подписи ---------- */

// Кто подписал и потеряет подпись после правки: соглашение пересоздаётся всегда,
// договор — если он ещё не подписан всеми (подписанный сервер не трогает)
const signerName = (party) => {
  const person =
    party.data?.attorney?.includes === true && party.data.attorney.person
      ? party.data.attorney.person
      : party;
  return [person.last_name, person.first_name, person.given_name].filter(Boolean).join(" ");
};

const signaturesLostOnEdit = computed(() => {
  const agreement = currentAgreement.value?.agreement;
  const contract = currentAgreement.value?.contract;
  if (!agreement) return [];

  const lost = [];
  const add = (document, titleKey) => {
    const names = (document?.parties || []).filter((p) => !!p.sigex_sign_id).map(signerName);
    if (names.length) {
      lost.push({ key: titleKey, title: t(`pages.documents.${titleKey}.title`), names: [...new Set(names)] });
    }
  };

  if (!contractFullySigned.value) add(contract, "contract");
  add(agreement, "agreement");

  return lost;
});

const editResetConfirmVisible = ref(false);

// «Редактировать» во вкладке: если подписи пропадут — сначала предупреждаем
const requestEdit = () => {
  if (signaturesLostOnEdit.value.length) {
    editResetConfirmVisible.value = true;
    return;
  }

  openModal("edit");
};

const confirmEditReset = () => {
  editResetConfirmVisible.value = false;
  openModal("edit");
};

// Ход подписания в шапке окна соглашения: «Договор 1/2 · Соглашение 0/3»
const signingSummary = computed(() =>
  ["contract", "agreement"]
    .map((key) => {
      const parties = currentAgreement.value?.[key]?.parties || [];
      if (!parties.length) return null;
      const signed = parties.filter((p) => !!p.sigex_sign_id).length;

      return {
        key,
        label: `${t(`pages.documents.${key}.title`)}: ${signed}/${parties.length}`,
        className: signed === parties.length ? "text-success" : "",
      };
    })
    .filter(Boolean),
);

const tabs_data = computed(() => [
  {
    name: "agreement",
    title: t("pages.documents.agreement.title"),
    icon: canViewDocument(currentAgreement.value.agreement) ? "pi pi-file" : "pi pi-lock",
    ...signingBadge(currentAgreement.value.agreement),
    component: documentTab,
    props: {
      type: "agreement",
      document: currentAgreement.value.agreement,
      editable: !agreementFullySigned.value,
      isInitiator: isInitiator.value,
      contractSigned: contractFullySigned.value,
      fileTitle:
        currentAgreement.value.agreement.template_name ||
        currentAgreement.value.agreement.agreement_type_name ||
        "",
      createdAt: currentAgreement.value.agreement.created_at || "",
      openModal: requestEdit,
      openSignModal,
      openVerifySignModal,
    },
  },
  {
    name: "contract",
    title: t("pages.documents.contract.title"),
    icon: canViewDocument(currentAgreement.value.contract) ? "pi pi-file" : "pi pi-lock",
    ...signingBadge(currentAgreement.value.contract),
    component: documentTab,
    props: {
      type: "contract",
      document: currentAgreement.value.contract,
      editable: !agreementFullySigned.value,
      isInitiator: isInitiator.value,
      fileTitle: t("pages.documents.contract.title"),
      createdAt: currentAgreement.value.agreement.created_at || "",
      openModal: requestEdit,
      openSignModal,
      openVerifySignModal,
    },
  },
]);

const openModal = (action) => {
  mode.value = action;

  switch (action) {
    case "create":
      canEdit.value = true;
      docData.value = createDocData();
      contractPoints.value = typicalContractPoints(docData.value.contract_lang);
      points.value = typicalAgreementPoints(docData.value.agreement_lang);
      break;

    case "edit":
      // Те же условия, что проверяет сервер: инициатор и соглашение подписано не всеми
      canEdit.value =
        authUser.value.user_id ===
          currentAgreement.value.agreement.initiator_id &&
        !agreementFullySigned.value;

      docData.value = {
        agreement_parties: currentAgreement.value.agreement.parties
          .filter((p) => p.is_mediator === 0)
          .map((backendParty) => {
            // Берутся данные стороны из бэкенда, и если в объекте 'data'
            // отсутствуют какие-то новые поля, defu берет их из свежего createParty()
            return defu(backendParty, createParty());
          }),

        agreement_type_id: currentAgreement.value.agreement.agreement_type_id,
        custom_template: {
          id: currentAgreement.value.agreement.custom_template_id || null,
          new: false,
          save: false,
          as_new: false,
          name: currentAgreement.value.agreement.template_name || null,
        },
        agreement_data: clonePlain(currentAgreement.value.agreement.data || {}),
        contract_data: {
          prepayment: currentAgreement.value.contract.data?.prepayment ?? null,
          award: currentAgreement.value.contract.data?.award ?? null,
        },
        contract_template: {
          id: currentAgreement.value.contract.data?.template_id ?? null,
          save: false,
          as_new: false,
          name: null,
        },
        // Документы без сохранённого языка — русские
        contract_lang: documentLangOr(currentAgreement.value.contract.data?.lang),
        agreement_lang: documentLangOr(currentAgreement.value.agreement.lang),
        mediator_id: currentAgreement.value.agreement.mediator_id,
      };

      // Копии — чтобы отменённые правки не оставались в открытом соглашении
      if (currentAgreement.value.agreement.points) {
        points.value = clonePlain(currentAgreement.value.agreement.points);
      }

      // Договоры, созданные до появления редактора, не содержат пунктов — берём типовые
      contractPoints.value = currentAgreement.value.contract.data?.points?.length
        ? clonePlain(currentAgreement.value.contract.data.points)
        : typicalContractPoints(docData.value.contract_lang);

      agreementModalIsVisible.value = false;
      break;

    default:
      break;
  }

  editDirty.value = false;
  modalIsVisible.value = true;
  currentStep.value = 1;
  modalClass.value =
    canEdit.value === true ? documentSteps.value[0].modalSize : "modal-lg";
};

const closeModal = ({ keepQuery = false } = {}) => {
  if (!keepQuery) dropOpenQuery();
  editDirty.value = false;
  pendingModal.value = false;
  errors.value = [];
  modalIsVisible.value = false;
  agreementModalIsVisible.value = false;
  // Карточка закрыта — при следующем открытии начинаем с первой вкладки
  lastAgreementUuid.value = null;

  setTimeout(() => {
    currentAgreement.value = null;
    docData.value = null;
    mode.value = null;
    points.value = typicalAgreementPoints();
    contractPoints.value = typicalContractPoints();
  }, 200);
};

/* ---------- Несохранённые изменения в мастере ---------- */

const editDirty = ref(false);
const closeConfirmVisible = ref(false);

// Крестик, Esc или «Назад»: с несохранёнными правками — спрашиваем
const requestCloseEditModal = () => {
  if (canEdit.value && editDirty.value) {
    closeConfirmVisible.value = true;
    return;
  }

  closeEditModal();
};

const confirmCloseEditModal = () => {
  closeConfirmVisible.value = false;
  editDirty.value = false;
  closeEditModal();
};

// Закрытие вкладки или обновление страницы с несохранёнными правками
const warnBeforeUnload = (event) => {
  if (modalIsVisible.value && editDirty.value) {
    event.preventDefault();
    event.returnValue = "";
  }
};

onMounted(() => window.addEventListener("beforeunload", warnBeforeUnload));
onBeforeUnmount(() => window.removeEventListener("beforeunload", warnBeforeUnload));

// Закрытие окна создания/редактирования.
// Если редактировали открытое соглашение — возвращаемся к его карточке,
// как после окон подписи и проверки подписи.
const closeEditModal = () => {
  if (mode.value !== "edit" || !currentAgreement.value) {
    closeModal();
    return;
  }

  editDirty.value = false;
  pendingModal.value = false;
  errors.value = [];
  modalIsVisible.value = false;
  agreementModalIsVisible.value = true;

  setTimeout(() => {
    docData.value = null;
    mode.value = null;
    points.value = typicalAgreementPoints();
    contractPoints.value = typicalContractPoints();
  }, 200);
};

const openSignModal = (mode) => {
  docMode.value = mode;
  signModalIsViisible.value = true;
  agreementModalIsVisible.value = false;
};

const closeSignModal = () => {
  signModalIsViisible.value = false;
  agreementModalIsVisible.value = true;
  signError.value = null;
  signQR.value = null;
  docMode.value = null;
};

const openVerifySignModal = (mode) => {
  docMode.value = mode;
  verifySignModalIsViisible.value = true;
  agreementModalIsVisible.value = false;
};

const closeVerifySignModal = () => {
  verifySignModalIsViisible.value = false;
  agreementModalIsVisible.value = true;
  docMode.value = null;
};

const subjectTypes = ref([
  {
    title: "natural_person",
    legal: false,
  },
  {
    title: "legal_entity",
    legal: true,
  },
]);

// computed — чтобы заголовки обновлялись при смене языка
const agreementsTableHeads = computed(() => [
  {
    title: t("pages.documents.agreement.agreement_type"),
    keyName: "types_of_agreements_lang.agreement_type_name",
    sortType: "alpha",
  },
  {
    title: t("pages.documents.initiator"),
    keyName: "initiator.last_name",
    sortType: "alpha",
  },
  {
    title: t("pages.documents.contract.status"),
    keyName: "contract_status_lang.status_type_name",
    sortType: "alpha",
  },
  {
    title: t("pages.documents.agreement.status"),
    keyName: "agreement_status_lang.status_type_name",
    sortType: "alpha",
  },
  {
    title: t("created_at"),
    keyName: "agreements.created_at",
    sortType: "numeric",
  },
]);

/* ---------- Обработка ошибок API ---------- */

const toast = useToast();

// Полноэкранная страница ошибки — только когда без данных страница бесполезна
// (первичная загрузка) или сессия закончилась
const redirectToErrorPage = (err) => {
  if (err?.response) {
    router.push({
      path: "/error",
      query: {
        status: err.response.status,
        message: err.response.data?.message,
        url: err.request?.responseURL,
      },
    });
  } else {
    router.push("/error");
  }
};

// Достаём текст ошибки из ответа (в т.ч. когда ответ пришёл как Blob)
const getApiErrorMessage = async (err) => {
  if (!err?.response) {
    return t("errors.network_error");
  }

  let data = err.response.data;

  if (typeof Blob !== "undefined" && data instanceof Blob) {
    try {
      data = JSON.parse(await data.text());
    } catch {
      data = null;
    }
  }

  return (
    data?.message || `${t("errors.server_error")} (${err.response.status})`
  );
};

// Ошибка внутри модалки или фонового действия: показываем уведомление
// и оставляем пользователя на месте, чтобы не потерять введённые данные
const notifyApiError = async (err, { keepsData = false } = {}) => {
  if (err?.response?.status === 401) {
    redirectToErrorPage(err);
    return;
  }

  const message = await getApiErrorMessage(err);

  toast.error({
    title: t("an_error_occurred"),
    message: keepsData ? `${message} ${t("errors.data_kept")}` : message,
  });
};

// Поля человека, которые подставляет поиск по ИИН
const LOOKUP_FIELDS = [
  ["last_name"],
  ["first_name"],
  ["given_name"],
  ["data", "phone"],
  ["data", "location", "id"],
  ["data", "location", "street"],
  ["data", "location", "house"],
  ["data", "location", "flat"],
];

const pickPath = (obj, path) => path.reduce((value, key) => value?.[key], obj);

const lookupValue = (path, value) => {
  if (value === null || value === undefined) return "";
  const text = String(value).trim().toLocaleLowerCase();
  // Телефон сравниваем по цифрам: маска могла отличаться
  return path[path.length - 1] === "phone" ? text.replace(/\D/g, "") : text;
};

// Пользователь уже ввёл что-то, что расходится с данными из базы?
const lookupConflicts = (current, found) =>
  LOOKUP_FIELDS.some((path) => {
    const typed = lookupValue(path, pickPath(current, path));
    const stored = lookupValue(path, pickPath(found, path));
    return typed !== "" && stored !== "" && typed !== stored;
  });

// Поиск по ИИН: подставляет ФИО, адрес и телефон из базы.
// Выбор, сделанный в форме для этого соглашения (тип субъекта, доверенность,
// участие в договоре), не трогаем: в базе он остался от прошлых соглашений.
// Если пользователь уже ввёл другие данные — не затираем их молча, а возвращаем
// { conflict: true, name, apply }: форма спросит, подставлять ли данные из базы.
const getUserById = async (partyIndex, iin, attorney) => {
  if (iin?.length !== 12) return null;

  try {
    const res = await $axiosPlugin.get("/users/get/" + iin);
    const party = docData.value.agreement_parties[partyIndex];

    if (!party) return null;

    if (!res.data.user) {
      toast.info({
        title: t("pages.documents.iin_search.not_found_title"),
        message: t("pages.documents.iin_search.not_found"),
      });
      return null;
    }

    const found = defu(res.data.user, createParty());
    const target = attorney ? party.data.attorney.person : party;

    const apply = () => {
      const fresh = structuredClone(found);

      if (attorney === false) {
        fresh.data.is_legal = party.data.is_legal;
        fresh.data.attorney = party.data.attorney;
        fresh.data.contract = party.data.contract;

        // Объект стороны сохраняем — меняем его поля, чтобы форма не пересоздавалась
        Object.assign(party, fresh);
      } else {
        party.data.attorney.person = fresh;
      }

      toast.success({
        title: t("pages.documents.iin_search.found_title"),
        message: t("pages.documents.iin_search.found"),
      });
    };

    if (lookupConflicts(target, found)) {
      return {
        conflict: true,
        name: [found.last_name, found.first_name, found.given_name].filter(Boolean).join(" "),
        apply,
      };
    }

    apply();
    return { applied: true };
  } catch (err) {
    // Поиск по ИИН — вспомогательный: при ошибке данные можно ввести вручную
    notifyApiError(err, { keepsData: true });
    return null;
  }
};

// computed — чтобы названия шагов обновлялись при смене языка
const documentSteps = computed(() => [
  {
    title: t("pages.documents.parties"),
    component: partiesForm,
    props: {
      errors,
      locations,
      legalForms,
      posts,
      attorneyTypes,
      subjectTypes,
      docData,
      getUserById,
      canAddParty,
      addParty,
    },
    modalSize: "modal-6xl",
  },
  {
    title: t("pages.documents.mediator.select.title"),
    component: selectMediator,
    props: {
      errors,
      mediators,
      docData,
      loading: attributesPending,
    },
    modalSize: "modal-4xl",
  },
  {
    title: t("pages.documents.contract.form"),
    component: contractForm,
    props: {
      errors,
      docData,
      mode,
    },
    modalSize: "modal-6xl",
  },
  {
    title: t("pages.documents.agreement.form"),
    component: agreementForm,
    props: {
      errors,
      agreementTypes,
      docData,
      mode,
    },
    modalSize: "modal-6xl",
  },
  // {
  //   title: t("pages.documents.agreement.preview"),
  //   component: previewAgreement,
  //   modalSize: "modal-4xl",
  // },
]);

const currentStep = ref(1);

// Возврат на предыдущий шаг — мгновенно, без лоадера: данные уже на клиенте
const backToStep = (step) => {
  errors.value = [];
  currentStep.value = step;
  modalClass.value = documentSteps.value[step - 1].modalSize;
  modalScrollBox.value?.scrollToTop(true);
};

// Справочники ещё грузятся (например, список медиаторов в мастере)
const attributesPending = ref(true);

const getAttributes = async () => {
  attributesPending.value = true;

  await $axiosPlugin
    .get(`/agreement/get_attributes?lang=${localeProperties.value.code}`)
    .then((res) => {
      locations.value = res.data.locations;
      legalForms.value = res.data.legal_forms;
      posts.value = res.data.posts;
      attorneyTypes.value = res.data.attorney_types;
      agreementTypes.value = res.data.agreement_types;
      banks.value = res.data.banks;
      colors.value = res.data.colors;
      mediators.value = res.data.mediators;
      documentStatuses.value = res.data.document_statuses || [];

      // Типовые пункты соглашения на всех языках: { ru: [...], kk: [...] }
      agreementTypicalPoints.value = res.data.typical_points || {};
      points.value = typicalAgreementPoints();

      // Типовые пункты договора на всех языках: { ru: [...], kk: [...] }
      contractTypicalPoints.value = res.data.contract_typical_points || {};
      contractPoints.value = typicalContractPoints();
    })
    .catch((err) => {
      // Справочники грузятся при открытии страницы, без них формы не работают
      redirectToErrorPage(err);
    })
    .finally(() => {
      attributesPending.value = false;
    });
};

// silent — обновить список без заглушек (после сохранения или подписи)
const getAgreements = async (url, { silent = false } = {}) => {
  if (!silent) pending.value = true;

  const formData = new FormData(searchFormRef.value);
  activeFiltersCount.value = [...formData.values()].filter(
    (value) => String(value).trim() !== "",
  ).length;
  const filterActive = activeFiltersCount.value > 0 || !!actionFilter.value;

  if (actionFilter.value) {
    formData.append("action_filter", actionFilter.value);
  }

  formData.append("per_page", perPage.value);
  formData.append("sort_key", sortKey.value); // Добавляем ключ сортировки
  formData.append("sort_direction", sortDirection.value); // Добавляем направление сортировки

  if (!url) {
    url = "agreement/get";
  }

  await $axiosPlugin
    .post(url, formData)
    .then((response) => {
      agreements.value = response.data;

      if (response.data.summary) {
        summary.value = response.data.summary;
      }

      // Пустой результат при активном фильтре не означает,
      // что у пользователя нет соглашений
      if (!filterActive || response.data.total > 0) {
        hasAgreements.value = response.data.total > 0;
      }

      pending.value = false;
    })
    .catch((err) => {
      // Первичная загрузка — без списка страница пустая, уводим на страницу ошибки.
      // Фильтры, пагинация, сортировка — оставляем текущий список и показываем уведомление.
      if (pendingPage.value) {
        redirectToErrorPage(err);
        return;
      }

      pending.value = false;
      notifyApiError(err);
    });
};

const getAgreement = async (uuid, { syncQuery = true } = {}) => {
  if (syncQuery) pushOpenQuery(uuid);

  // Другое соглашение — открываем с первой вкладки; то же (перезагрузка после подписи) — оставляем
  if (uuid !== lastAgreementUuid.value) {
    agreementTabIndex.value = 0;
    lastAgreementUuid.value = uuid;
  }

  agreementModalIsVisible.value = true;
  pendingModal.value = true;
  await $axiosPlugin
    .post("agreement/get/" + uuid, {
      lang: localeProperties.value.code,
    })
    .then(async (response) => {
      // Сбрасываем и ждём один рендер, чтобы вкладки документа
      // перемонтировались и заново загрузили PDF
      currentAgreement.value = null;
      await nextTick();
      currentAgreement.value = response.data;
      pendingModal.value = false;
    })
    .catch((err) => {
      // Закрываем пустое окно с лоадером, пользователь остаётся в списке
      pendingModal.value = false;
      agreementModalIsVisible.value = false;
      dropOpenQuery();
      notifyApiError(err);
    });
};

const wizardForm = ref(null);

// После ошибки проверки — к первому полю с ошибкой текущего шага, а не в начало формы:
// ошибка может быть в третьей стороне или в конце длинной формы
const scrollToFirstError = async () => {
  // Свёрнутые карточки с ошибками разворачиваются — ждём, пока они отрисуются
  await nextTick();
  await nextTick();

  const step = wizardForm.value?.children?.[currentStep.value - 1];
  const target = step?.querySelector('[aria-invalid="true"], .label-error, [role="alert"]');

  if (!target) {
    modalScrollBox.value?.scrollToTop(true);
    return;
  }

  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });

  // Курсор — в поле с ошибкой (у подписи поля — в связанное с ней поле)
  const control = target.matches("input, select, textarea")
    ? target
    : target.closest(".form-group-border")?.querySelector("input, select, textarea");

  control?.focus({ preventScroll: true });
};

const saveAgreement = async () => {
  pendingModal.value = true;

  await $axiosPlugin
    .post("/agreement/save", {
      ...docData.value,
      points: points.value,
      contract_points: contractPoints.value,
      uuid: currentAgreement.value
        ? currentAgreement.value.agreement.uuid
        : null,
      lang: localeProperties.value.code,
      step: currentStep.value,
    })
    .then((res) => {
      errors.value = [];
      if (res.data.step) {
        currentStep.value = res.data.step + 1;
        modalClass.value = documentSteps.value[res.data.step].modalSize;
        pendingModal.value = false;
        modalScrollBox.value.scrollToTop(true);

        if (res.data.preview) {
          // { ru: '<html>', kk: '<html>' }; старый формат (строка) — как русский
          previewDocuments.value =
            typeof res.data.preview === "string"
              ? { ru: res.data.preview }
              : res.data.preview;
        }

        if (res.data.step === 2) {
          contractPreviewDocuments.value = res.data.contract_preview || {};
        }
      } else {
        closeModal();
        getAgreements(undefined, { silent: true }).then(() => {
          if (res.data.uuid) {
            getAgreement(res.data.uuid);
          }
        });
      }
    })
    .catch((err) => {
      pendingModal.value = false;

      if (err.response?.status == 422) {
        errors.value = err.response.data;
        scrollToFirstError();
        return;
      }

      // Форма остаётся открытой с введёнными данными — можно повторить
      notifyApiError(err, { keepsData: true });
    });
};

const getMyAgreementTemplates = async () => {
  pendingModal.value = true;

  await $axiosPlugin
    .get("/agreement/get_my_templates")
    .then((res) => {
      myTemplates.value = res.data;
      pendingModal.value = false;
    })
    .catch((err) => {
      pendingModal.value = false;
      notifyApiError(err, { keepsData: true });
    });
};

// Шаблоны уже загружены, поэтому подставляем пункты сразу, без лоадера
const selectTemplate = async () => {
  const template = myTemplates.value.find(
    (t) => docData.value.custom_template.id === t.template_id,
  );

  if (!template) return;

  // Выбран существующий шаблон — это уже не создание нового
  // (режим создания включается и при смене языка, когда шаблона на нём нет)
  docData.value.custom_template.new = false;
  docData.value.custom_template.save = false;
  docData.value.custom_template.as_new = false;

  // Название — чтобы «Сохранить изменения в шаблоне» не требовало вводить его заново
  docData.value.custom_template.name = template.template_name;

  // Соглашение составляется на языке выбранного шаблона
  if (template.lang) {
    docData.value.agreement_lang = documentLangOr(template.lang);
  }

  if (template.data) {
    // Сбрасываем и ждём один рендер, чтобы редакторы пунктов
    // перемонтировались с данными шаблона
    points.value = [];
    await nextTick();
    points.value = template.data;
  }
};

provide("banks", banks);
provide("colors", colors);
provide("previewDocument", previewDocument);
provide("contractPreviewDocument", contractPreviewDocument);
provide("points", points);

// Смена языка соглашения: шапка, текст и подписи PDF будут на нём.
// Если выбран шаблон на другом языке — берём шаблон с тем же названием на новом
// языке, а если такого нет — сбрасываем шаблон и подставляем типовые пункты
// (в «Своём шаблоне» это становится созданием нового шаблона).
const setAgreementLang = async (lang) => {
  docData.value.agreement_lang = documentLangOr(lang);
  lang = docData.value.agreement_lang;

  const template = docData.value.custom_template;

  if (template?.id) {
    const current = myTemplates.value.find((t) => t.template_id === template.id);

    // Шаблон уже на этом языке (или шаблоны ещё не загружены) — текст не трогаем
    if (!current || current.lang === lang) return;

    const twin = myTemplates.value.find(
      (t) => t.lang === lang && t.template_name === current.template_name,
    );

    if (twin) {
      template.id = twin.template_id;
      await selectTemplate();
      return;
    }

    template.id = null;
    template.name = null;
    template.new = true;
    template.save = true;
    template.as_new = false;
  }

  points.value = [];
  await nextTick();
  points.value = typicalAgreementPoints(docData.value.agreement_lang);
};

provide("setAgreementLang", setAgreementLang);
provide("myTemplates", myTemplates);
provide("selectTemplate", selectTemplate);
provide("getMyAgreementTemplates", getMyAgreementTemplates);

/* ---------- Договор медиации: шаблоны и пункты ---------- */

const getMyContractTemplates = async () => {
  try {
    const res = await $axiosPlugin.get("/agreement/get_my_contract_templates");
    myContractTemplates.value = res.data;
  } catch (err) {
    // Шаблоны необязательны: без них работает типовой договор
    notifyApiError(err, { keepsData: true });
  }
};

// templateId = null — вернуться к типовому договору
const selectContractTemplate = async (templateId) => {
  const template = myContractTemplates.value.find(
    (t) => t.template_id === templateId,
  );

  const source = template?.data?.length
    ? template.data
    : typicalContractPoints(docData.value?.contract_lang);

  // Сбрасываем и ждём один рендер, чтобы редакторы пунктов
  // перемонтировались с новым текстом
  contractPoints.value = [];
  await nextTick();
  contractPoints.value = clonePlain(source);
};

provide("contractPoints", contractPoints);
provide("myContractTemplates", myContractTemplates);
provide("getMyContractTemplates", getMyContractTemplates);
provide("selectContractTemplate", selectContractTemplate);
provide("typicalContractPoints", typicalContractPoints);

const signWithNCALayer = async () => {
  pendingModal.value = true;

  try {
    await connectNCALayer(ncaLayer);
  } catch (err) {
    signError.value = {
      message: t("errors.failed_to_connect_ncalayer"),
      description: err.toString(),
      status: null,
    };
    pendingModal.value = false;
    return;
  }

  let base64EncodedSignature;

  try {
    const { data } = await $axiosPlugin.get(
      config.public.apiBase +
        "/document/get_file/" +
        docMode.value +
        "/original/" +
        currentAgreement.value[docMode.value].uuid,
    );

    base64EncodedSignature = await ncaLayer.value.basicsSignCMS(
      NCALayerClient.basicsStorageAll,
      data.data, // здесь поддерживаются String | ArrayBuffer | Blob | File, строки интерпретируются как Base64
      NCALayerClient.basicsCMSParamsDetached,
      NCALayerClient.basicsSignerSignAny, // здесь используется ключ подписания
    );
  } catch (err) {
    // Отмена в окне NCALayer — не ошибка: просто остаёмся на выборе способа
    if (!err.canceledByUser) {
      signError.value = {
        message: t("an_error_occurred"),
        description: err?.response?.data?.message || err.toString(),
        status: err?.response?.status || null,
      };
    }
    pendingModal.value = false;
    return;
  }

  sign(base64EncodedSignature[0] || base64EncodedSignature);
};

// Ключ попытки подписи через приложение eGov: по нему сервер сохраняет результат
let qrReturnKey = null;

const getQR = async () => {
  pendingModal.value = true;
  qrReturnKey = null;
  await $axiosPlugin
    .post("/auth/get_qr", {
      data: currentAgreement.value[docMode.value].uuid,
      mode: "sign",
    })
    .then((res) => {
      if (res.data.message) {
        signError.value = {
          message: t("errors.server_error"),
          description: res.data.message,
          status: res.status,
        };
        pendingModal.value = false;
        return;
      }

      qrReturnKey = res.data.return_key || null;
      sendQR(res.data.dataURL);

      signQR.value = res.data;
      pendingModal.value = false;
    })
    .catch((err) => {
      signError.value = {
        message: t("errors.server_error"),
        description: err?.response?.data?.message || err?.toString(),
        status: err?.response?.status || null,
      };
      pendingModal.value = false;
      return;
    });
};

// Отдаём документ в SIGEX: сервер сам берёт PDF по ключу попытки (return_key),
// браузер файл не пересылает — подписать можно только настоящий документ
const sendQR = async (dataURL) => {
  const agreement_name =
    currentAgreement.value.agreement.template_name ||
    currentAgreement.value.agreement.agreement_type_name;

  await $axiosPlugin
    .post("/auth/send_qr", {
      url: dataURL,
      return_key: qrReturnKey,
      title: {
        nameEn: agreement_name,
        nameRu: agreement_name,
        nameKz: agreement_name,
      },
    })
    .then((res) => {
      if (res.data.url) {
        signWithQR(res.data.url);
      }
    })
    .catch((err) => {
      signError.value = {
        message: t("errors.server_error"),
        description: err?.response?.data?.message || err?.toString(),
        code: err?.response?.data?.code,
        status: err?.response?.status || null,
      };
      pendingModal.value = false;
    });
};

const signWithQR = async (signURL) => {
  pendingModal.value = true;

  await $axiosPlugin
    .post("/auth/sign_qr", {
      url: signURL,
      data: currentAgreement.value[docMode.value].uuid,
      lang: localeProperties.value.code,
      mode: "sign",
      return_key: qrReturnKey,
    })
    .then((res) => {
      // Сервер уже сохранил подпись (даже если эта вкладка потом закроется)
      if (res.data.signed) {
        pendingModal.value = false;
        afterSigned();
        return;
      }

      if (res.data.message) {
        signError.value = {
          message: t("errors.server_error"),
          description: res.data.message,
          status: res.status,
        };
        pendingModal.value = false;
        return;
      }

      if (res.data.token) {
        sign(res.data.token);
      }
    })
    .catch((err) => {
      signError.value = {
        message: t("errors.server_error"),
        description: err?.response?.data?.message || err?.toString(),
        code: err?.response?.data?.code,
        status: err?.response?.status || null,
      };
      pendingModal.value = false;
      return;
    });
};

// Подпись сохранена — обновляем окно соглашения и строку в списке
const afterSigned = () => {
  const uuid = currentAgreement.value.agreement.uuid;
  closeSignModal();
  getAgreement(uuid, { syncQuery: false });
  getAgreements(undefined, { silent: true });
};

const sign = async (signature) => {
  await $axiosPlugin
    .post("/agreement/sign/" + currentAgreement.value.agreement.uuid, {
      lang: localeProperties.value.code,
      mode: docMode.value,
      signature: signature,
    })
    .then(() => {
      afterSigned();
    })
    .catch(async (err) => {
      if (err?.response?.status === 401) {
        redirectToErrorPage(err);
        return;
      }

      // Любую ошибку показываем прямо в окне подписи —
      // там уже есть блок ошибки и кнопка повторить
      signError.value = {
        message: t("an_error_occurred"),
        description: await getApiErrorMessage(err),
        status: err?.response?.status || null,
      };
    })
    .finally(() => {
      pendingModal.value = false;
    });
};

// Имя .cms-файла: «Название дата.pdf.cms». Внутри CMS нет имени документа —
// программы проверки (ezSigner, NCALayer, sigex) называют извлечённый файл
// по имени .cms без «.cms», поэтому «.pdf» должно стоять перед ним
const cmsFileName = () => {
  const agreement = currentAgreement.value.agreement;
  const title =
    docMode.value === "contract"
      ? t("pages.documents.contract.title")
      : agreement.template_name || agreement.agreement_type_name;
  const created = agreement.created_at ? new Date(agreement.created_at) : null;
  const date =
    created && !Number.isNaN(created.getTime())
      ? created.toLocaleDateString(localeProperties.value.code === "kk" ? "kk-KZ" : "ru-RU")
      : "";
  const base = [title, date]
    .filter(Boolean)
    .join(" ")
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return `${base || currentAgreement.value[docMode.value].uuid}.pdf.cms`;
};

const getCmsFile = async () => {
  pendingModal.value = true;

  try {
    const res = await $axiosPlugin.get(
      "/agreement/cms/" +
        docMode.value +
        "/" +
        currentAgreement.value.agreement.uuid,
      {
        responseType: "blob",
      },
    );

    const blob = new Blob([res.data], {
      type: "application/pkcs7-mime",
    });

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = cmsFileName();
    document.body.appendChild(link);
    link.click();

    link.remove();
    window.URL.revokeObjectURL(url);
  } catch (err) {
    // Окно проверки подписи не показывает signError (он отображается
    // только в окне подписания), поэтому сообщаем уведомлением.
    // Ответ пришёл как Blob — текст ошибки достаёт getApiErrorMessage.
    await notifyApiError(err);
  } finally {
    pendingModal.value = false;
  }
};

// Скрытие панели не сбрасывает фильтр: количество активных фильтров
// остаётся видно на кнопке, сброс — отдельной кнопкой
const showHideAgreementSearchFilter = () => {
  searchFilter.value = !searchFilter.value;
};

const resetAgreementSearchFilter = () => {
  searchFormRef.value.reset();
  dateFrom.value = "";
  dateTo.value = "";
  getAgreements();
};

// «Ничего не найдено»: сбросить и панель фильтров, и быстрый фильтр
const resetAllFilters = () => {
  actionFilter.value = null;
  resetAgreementSearchFilter();
};

// Селекты, даты и чекбокс применяются сразу, текстовый поиск — с задержкой
const applyFilter = () => getAgreements();
const debounceSearch = debounceHandler(() => getAgreements(), 500);
const debounceAgreements = debounceHandler(() => getAgreements(), 300);

watch([actionFilter, sortKey, sortDirection], syncListQuery);

/* ---------- Возврат из приложения eGov после подписи (/dashboard?d=ключ) ---------- */

const SIGN_RETURN_ATTEMPTS = 15;
const SIGN_RETURN_DELAY_MS = 1500;

const handleSignReturn = async (key) => {
  router.replace({ query: queryWith({ d: null }) });

  agreementModalIsVisible.value = true;
  pendingModal.value = true;

  let result = null;

  for (let i = 0; i < SIGN_RETURN_ATTEMPTS; i++) {
    try {
      const res = await $axiosPlugin.post("/auth/sign_return", { key });
      result = res.data;
    } catch (err) {
      agreementModalIsVisible.value = false;
      pendingModal.value = false;
      toast.error({ title: t("pages.documents.sign_return.expired") });
      return;
    }

    if (result.status !== "pending") break;
    await new Promise((resolve) => setTimeout(resolve, SIGN_RETURN_DELAY_MS));
  }

  if (result.status === "signed") {
    toast.success({ title: t("pages.documents.sign_return.signed") });
  } else if (result.status === "error") {
    toast.error({ title: t("pages.documents.sign_return.failed"), message: result.message || "" });
  } else {
    toast.info({ title: t("pages.documents.sign_return.pending") });
  }

  getAgreement(result.uuid);
  getAgreements(undefined, { silent: true });
};

onMounted(() => {
  getAttributes();
  readListQuery();

  getAgreements().then(() => {
    pendingPage.value = false;

    if (typeof route.query.d === "string") {
      handleSignReturn(route.query.d);
    } else if (typeof route.query.open === "string") {
      // Ссылка или обновление страницы с открытым соглашением
      getAgreement(route.query.open, { syncQuery: false });
    }
  });
});

const clearQR = () => {
  signQR.value = null;
};

// Сбросить ошибку подписи и вернуться к выбору способа — без перезагрузки страницы
const retrySign = () => {
  signError.value = null;
  signQR.value = null;
  pendingModal.value = false;
};
</script>
