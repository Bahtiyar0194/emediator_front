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

      <!-- Пакет подписей: приветствие со стартовыми, «осталось мало», «закончились» -->
      <div v-if="billing?.payer" class="col-span-12">
        <signaturesBanner
          :billing="billing"
          :userId="authUser?.user_id"
          @open="openSignaturesModal()"
        />
      </div>

      <!-- Поиск — всегда на виду (самое частое действие); редкие фильтры — в панели.
           Поле относится к форме фильтров через form=…, хотя стоит вне её -->
      <div class="col-span-12" v-show="hasAgreements">
        <div class="flex flex-wrap items-center gap-2">
          <div class="form-group-border active flex-1 min-w-[14rem]">
            <i class="ph ph-magnifying-glass" aria-hidden="true"></i>
            <input
              id="filter-search"
              type="search"
              name="search"
              form="agreement-filter-form"
              autocomplete="off"
              @input="debounceSearch"
              placeholder=" "
            />
            <label for="filter-search">{{ $t("pages.documents.agreement.search_query") }}</label>
          </div>

          <button @click="showHideAgreementSearchFilter" class="btn btn-light" type="button">
            <i class="ph ph-sliders-horizontal"></i>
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

          <button class="btn btn-primary" type="button" @click="startCreate">
            <i class="ph ph-plus"></i>
            {{ $t("pages.documents.agreement.create") }}
          </button>
        </div>
      </div>

      <!-- Блок «Требует действия»: клик по карточке включает быстрый фильтр.
           Счётчики — всегда по своим соглашениям; администратор, смотрящий чужие, это видит -->
      <div class="col-span-12" v-if="hasAgreements">
        <p v-if="adminWideView" class="summary-scope">
          <i class="ph ph-user" aria-hidden="true"></i>
          {{ $t("pages.documents.agreement.summary.mine_only") }}
        </p>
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
              <i class="ph" :class="card.icon"></i>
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

      <!-- Соглашения одного медиатора (переход из отчёта для администратора) -->
      <div v-if="mediatorFilter" class="col-span-12">
        <span class="filter-chip">
          <i class="ph ph-user" aria-hidden="true"></i>
          {{ $t("pages.documents.agreement.mediator_filter", { name: mediatorFilterName || mediatorFilter }) }}
          <button
            type="button"
            class="filter-chip-remove"
            :aria-label="$t('pages.documents.agreement.mediator_filter_off')"
            :title="$t('pages.documents.agreement.mediator_filter_off')"
            @click="clearMediatorFilter"
          >
            <i class="ph ph-x"></i>
          </button>
        </span>
      </div>

      <!-- Включён быстрый фильтр из блока «Требует действия» — видно и легко снять -->
      <div v-if="actionFilter" class="col-span-12">
        <span class="filter-chip">
          <i class="ph ph-funnel" aria-hidden="true"></i>
          {{ actionFilterTitle }}
          <button
            type="button"
            class="filter-chip-remove"
            :aria-label="$t('pages.documents.agreement.quick_filter_off')"
            :title="$t('pages.documents.agreement.quick_filter_off')"
            @click="toggleActionFilter(actionFilter)"
          >
            <i class="ph ph-x"></i>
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
                <i class="ph ph-x"></i>
              </button>
            </div>
            <form id="agreement-filter-form" @submit.prevent ref="searchFormRef">
              <div class="custom-grid">

                <div class="col-span-12">
                  <div class="form-group-border select active label-active">
                    <i class="ph ph-file-text"></i>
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
                    <i class="ph ph-file-text"></i>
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
                    <i class="ph ph-calendar-blank"></i>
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
                    <i class="ph ph-calendar-blank"></i>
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

                <roleProvider :roles="[1, 5]">
                  <div class="col-span-12">
                    <label class="custom-radio-checkbox">
                      <input
                        v-model="showAllAgreements"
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
                      <i class="ph ph-arrow-counter-clockwise"></i>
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
          <!-- Подсказка нужна один раз: «Понятно» скрывает её на этом устройстве -->
          <div v-if="!statusHintHidden" class="mb-5 flex items-start gap-3">
            <p class="field-hint flex-1">
              <i class="ph ph-info" aria-hidden="true"></i>
              {{ $t("pages.documents.agreement.status_hint") }}
            </p>
            <button type="button" class="btn btn-light btn-sm shrink-0" @click="hideStatusHint">
              {{ $t("pages.documents.agreement.status_hint_ok") }}
            </button>
          </div>

          <!-- Мобильная сортировка: на телефоне нет заголовков таблицы -->
          <!-- Телефон: понятные варианты сортировки вместо заголовков колонок таблицы -->
          <div v-if="!isDesktop" class="mb-3">
            <div class="form-group-border select active label-active">
              <i class="ph ph-arrows-down-up" aria-hidden="true"></i>
              <select id="mobile-sort" :value="mobileSortValue" @change="applyMobileSort($event.target.value)">
                <option v-for="option in mobileSortOptions" :key="option.value" :value="option.value">
                  {{ option.title }}
                </option>
              </select>
              <label for="mobile-sort">{{ $t("sort_by") }}</label>
            </div>
          </div>

          <!-- Мобильный список карточек (на компьютере не создаётся вовсе, а не скрыт стилем) -->
          <div
            v-if="!isDesktop"
            class="relative flex flex-col gap-2 rounded-xl"
            :aria-busy="pending ? 'true' : null"
          >
            <agreementListRows
              layout="cards"
              :items="agreements.data"
              :pending="pending"
              :skeletonRows="skeletonRows"
              @open="getAgreement"
            />
          </div>

          <!-- Таблица для планшета и десктопа -->
          <div v-if="isDesktop">
          <div class="table table-striped table-sm selectable">
            <table ref="tableRef" :aria-busy="pending ? 'true' : null">
              <thead>
                <tr>
                  <template v-for="(head, index) in agreementsTableHeads" :key="index">
                    <sortTableHead
                      v-if="head.keyName"
                      :title="head.title"
                      :keyName="head.keyName"
                      :sortKey="sortKey"
                      :sortDirection="sortDirection"
                      :sortType="head.sortType"
                      :sortHandler="debounceAgreements"
                      @update:sortKey="sortKey = $event"
                      @update:sortDirection="sortDirection = $event"
                    />
                    <!-- Без сортировки (стороны) -->
                    <th v-else>{{ head.title }}</th>
                  </template>
                </tr>
              </thead>

              <tbody>
                <agreementListRows
                  layout="table"
                  :items="agreements.data"
                  :pending="pending"
                  :skeletonRows="skeletonRows"
                  @open="getAgreement"
                />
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
              <i class="ph ph-funnel-x"></i>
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
              @click="startCreate"
            >
              <i class="ph ph-plus"></i>
              {{ $t("pages.documents.agreement.create") }}
            </button>
          </div>
        </alert>
      </div>
    </div>
  </div>

  <!-- keepContent: на время подписи и правки окно скрыто, но вкладки и PDF сохраняются
       (содержимое и так удаляется при закрытии: currentAgreement = null) -->

  <modal
    :show="agreementModalIsVisible"
    keepContent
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
          <span v-if="currentPartiesText" class="font-medium">{{ currentPartiesText }}</span>
          <span v-if="currentPartiesText" aria-hidden="true">·</span>
          <span>{{ formatDay(currentAgreement.agreement.created_at) }}</span>
          <!-- Инициатор: в списке его колонки нет — показываем здесь -->
          <template v-if="currentInitiatorName">
            <span aria-hidden="true">·</span>
            <span>{{ $t("pages.documents.agreement.initiator_short", { name: currentInitiatorName }) }}</span>
          </template>
          <template v-for="item in signingSummary" :key="item.key">
            <span aria-hidden="true">·</span>
            <span :class="item.className">{{ item.label }}</span>
          </template>
        </p>
        <!-- Соглашение подписано всеми — подписавший за сторону может оценить медиатора -->
        <mediatorRating
          v-if="currentAgreement?.rating"
          :uuid="currentAgreement.agreement.uuid"
          :rating="currentAgreement.rating"
          @update="currentAgreement.rating = $event"
        />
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
            scrollMaxHeight="var(--modal-body-max-h, 80vh)"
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
              <!-- Шаг создаётся при первом переходе на него и дальше сохраняется:
                   иначе при открытии мастера сразу строились бы все шаги, включая
                   сотню пунктов договора -->
              <component
                v-if="step.component && visitedSteps.has(index + 1)"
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
            <i class="ph ph-arrow-left"></i>
            {{ $t("back") }}
          </button>

          <button class="btn btn-primary" type="submit" form="agreement-wizard-form">
            <template v-if="currentStep !== documentSteps.length">
              <i class="ph ph-arrow-right"></i>
              {{ $t("continue") }}
            </template>
            <template v-else>
              <i class="ph ph-check"></i>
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
      <!-- Что именно подписывают: договор медиации или соглашение -->
      <h4>
        {{ $t(docMode === "contract" ? "pages.documents.sign.title_contract" : "pages.documents.sign.title_agreement") }}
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
            <i class="ph ph-download-simple"></i>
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
            <i class="ph ph-arrow-square-out"></i>
            {{ $t("pages.documents.sign.verify.open_site") }}
          </a>
        </div>

        <stepName :num="3" :title="$t('pages.documents.sign.verify.step_3')" />

        <div class="col-span-12">
          <p class="field-hint">
            <i class="ph ph-info" aria-hidden="true"></i>
            {{ $t("pages.documents.sign.verify.step_3_hint") }}
          </p>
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
          <i class="ph ph-trash"></i>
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
          <i class="ph ph-pencil-simple"></i>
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
          <i class="ph ph-x"></i>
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
import agreementListRows from "../../components/documents/agreementListRows.vue";
import mediatorRating from "../../components/documents/mediatorRating.vue";
import { formatDay as formatDayIn } from "../../utils/formatDate";
import alert from "../../components/ui/alert.vue";
import signaturesBanner from "../../components/billing/signaturesBanner.vue";
import steps from "@/components/ui/steps.vue";
import stepName from "../../components/ui/stepName.vue";
import stickyBox from "../../components/ui/stickyBox.vue";
import pagination from "../../components/ui/pagination.vue";
import sortTableHead from "../../components/ui/sortTableHead.vue";
import signButtons from "../../components/sign/signButtons.vue";
import custom from "../../components/table/custom.vue";
import graphic from "../../components/table/graphic.vue";
import { debounceHandler } from "../../utils/debounceHandler";

import partiesForm from "../../components/documents/partiesForm.vue";
import { createFreeText, isFreeText, pointsToFreeHtml } from "../../utils/freeText";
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

// Соглашения одного медиатора — из отчёта (?mediator=id&mname=ФИО); сервер учитывает только у администратора
const mediatorFilter = ref(null);
const mediatorFilterName = ref("");

const summaryCards = computed(() => [
  {
    key: "awaiting_my_signature",
    title: t("pages.documents.agreement.summary.awaiting_my_signature"),
    icon: "ph-note-pencil",
    color:
      summary.value.awaiting_my_signature > 0 ? "text-warning" : "text-inactive",
  },
  {
    key: "awaiting_others",
    title: t("pages.documents.agreement.summary.awaiting_others"),
    icon: "ph-clock",
    color: "text-corp",
  },
  {
    key: "completed",
    title: t("pages.documents.agreement.summary.completed"),
    icon: "ph-check-circle",
    color: "text-success",
  },
]);

// Дата в языке интерфейса, а не браузера (форматтер создаётся один раз — utils/formatDate)
const formatDay = (value) => formatDayIn(value, localeProperties.value.code);

// Телефон — карточки, планшет и компьютер — таблица. Создаётся только один вариант,
// а не оба со скрытием стилем. До монтирования (SSR) — таблица; список тогда ещё пуст
const DESKTOP_QUERY = "(min-width: 768px)";
const isDesktop = ref(true);
let desktopMedia = null;
const syncDesktop = () => {
  isDesktop.value = Boolean(desktopMedia?.matches);
};

onMounted(() => {
  desktopMedia = window.matchMedia?.(DESKTOP_QUERY) || null;
  syncDesktop();
  desktopMedia?.addEventListener?.("change", syncDesktop);
});

onBeforeUnmount(() => {
  desktopMedia?.removeEventListener?.("change", syncDesktop);
});

const actionFilterTitle = computed(
  () => summaryCards.value.find((card) => card.key === actionFilter.value)?.title || "",
);

// Даты фильтра — чтобы «с» не было позже «по»
const dateFrom = ref("");
const dateTo = ref("");

// Сортировка на телефоне — готовые варианты вместо «колонка + направление»
const mobileSortOptions = computed(() => [
  { value: "agreements.created_at|desc", title: t("pages.documents.agreement.sort.newest") },
  { value: "agreements.created_at|asc", title: t("pages.documents.agreement.sort.oldest") },
  { value: "types_of_agreements_lang.agreement_type_name|asc", title: t("pages.documents.agreement.sort.by_type") },
]);

const mobileSortValue = computed(() => {
  const value = `${sortKey.value}|${sortDirection.value}`;
  // Сортировка с компьютера, которой нет среди вариантов, — показываем «сначала новые»
  return mobileSortOptions.value.some((option) => option.value === value)
    ? value
    : mobileSortOptions.value[0].value;
});

const applyMobileSort = (value) => {
  const [key, direction] = value.split("|");
  sortKey.value = key;
  sortDirection.value = direction;
  getAgreements();
};

// «Показать все соглашения» (администратор) — нужно знать и вне формы
const showAllAgreements = ref(false);

// Администратор смотрит не только свои соглашения — счётчики «Требует действия» помечаем «Мои»
const adminWideView = computed(() => showAllAgreements.value || Boolean(mediatorFilter.value));

// Подсказка о двух статусах нужна один раз: «Понятно» скрывает её на этом устройстве
const STATUS_HINT_KEY = "emediator.statusHintHidden";
const statusHintHidden = ref(false);

const hideStatusHint = () => {
  statusHintHidden.value = true;
  try {
    localStorage.setItem(STATUS_HINT_KEY, "1");
  } catch {
    /* хранилище недоступно (приватный режим) — скрываем до перезагрузки */
  }
};

onMounted(() => {
  try {
    statusHintHidden.value = localStorage.getItem(STATUS_HINT_KEY) === "1";
  } catch {
    statusHintHidden.value = false;
  }
});

// Инициатор в заголовке окна соглашения: «вы» или «Иванов И.»
const currentInitiatorName = computed(() => {
  const agreement = currentAgreement.value?.agreement;
  if (!agreement) return "";
  if (agreement.initiator_id && agreement.initiator_id === authUser.value?.user_id) {
    return t("pages.documents.agreement.initiator_you");
  }

  return [agreement.initiator_last_name, agreement.initiator_first_name ? `${agreement.initiator_first_name[0]}.` : ""]
    .filter(Boolean)
    .join(" ");
});

// Стороны в заголовке окна соглашения: «Иванов И., ТОО «Ромашка»» (без медиатора)
const currentPartiesText = computed(() => {
  const parties = (currentAgreement.value?.agreement?.parties || []).filter((p) => p.is_mediator !== 1);
  const names = parties
    .map((p) =>
      p.data?.is_legal === true && p.data.company_name
        ? p.data.company_name
        : [p.last_name, p.first_name ? `${p.first_name[0]}.` : ""].filter(Boolean).join(" "),
    )
    .filter(Boolean);

  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} ${t("pages.documents.tab.status.and_more", { count: names.length - 2 })}`;
});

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
      mediator: mediatorFilter.value,
      mname: mediatorFilter.value ? mediatorFilterName.value : null,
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

  if (typeof route.query.mediator === "string" && /^\d+$/.test(route.query.mediator)) {
    mediatorFilter.value = route.query.mediator;
    mediatorFilterName.value = typeof route.query.mname === "string" ? route.query.mname : "";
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

// Уведомление открыло другое соглашение, пока страница уже открыта
const openFromQuery = (open, previous) => {
  if (typeof open !== "string") return;
  if (agreementModalIsVisible.value && lastAgreementUuid.value === open) return;

  if (modalIsVisible.value && editDirty.value) {
    // Несохранённые правки: возвращаем адрес и спрашиваем
    router.replace({ query: queryWith({ open: previous || null }) });
    closeConfirmVisible.value = true;
    return;
  }

  signModalIsViisible.value = false;
  verifySignModalIsViisible.value = false;
  // Адрес сменили переходом — «Назад» закроет окно
  openPushed = true;

  if (modalIsVisible.value) {
    // Мастер закрывается с задержкой на анимацию — открываем после неё
    closeModal({ keepQuery: true });
    setTimeout(() => getAgreement(open, { syncQuery: false }), 250);
    return;
  }

  getAgreement(open, { syncQuery: false });
};

// Пришли новые уведомления (подпись, изменение) — обновляем список без лоадера
const { refresh: refreshNotifications, version: notificationsVersion } = useNotifications();

watch(notificationsVersion, () => {
  if (!pendingPage.value) getAgreements(undefined, { silent: true });
});

// «Назад» в браузере убрал ?open= — закрываем окна соглашения
watch(
  () => route.query.open,
  (open, previous) => {
    if (open) {
      openFromQuery(open, previous);
      return;
    }

    if (!previous) return;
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

const clearMediatorFilter = () => {
  mediatorFilter.value = null;
  mediatorFilterName.value = "";
  getAgreements();
};

// Повторный клик по активной карточке снимает быстрый фильтр
const toggleActionFilter = (key) => {
  actionFilter.value = actionFilter.value === key ? null : key;
  getAgreements();
};
const currentAgreement = ref(null);
// Дерево населённых пунктов — справочник только для чтения и заменяется целиком:
// без глубокой реактивности обход дерева при выборе адреса идёт без прокси
const locations = shallowRef([]);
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

// Чистый текст документа в нужном режиме. Одним окном: договор — типовой текст
// с номерами, произвольное соглашение — пустое окно
const freshContractText = (lang, free = false) => {
  const typical = typicalContractPoints(lang);
  return free ? createFreeText(pointsToFreeHtml(typical)) : typical;
};

const freshAgreementText = (lang, free = false) =>
  free ? createFreeText() : typicalAgreementPoints(lang);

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
    icon: "ph ph-table",
    component: custom,
    props: {},
  },
  {
    name: "repayment_schedule",
    title: t("table.repayment_schedule.title"),
    icon: "ph ph-calendar-blank",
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

// Вкладка при открытии соглашения: где нужна подпись пользователя — сначала договор,
// затем соглашение; подписывать нечего — соглашение (главный документ).
// Индексы — по порядку в tabs_data: 0 — договор, 1 — соглашение
const hasMyUnsigned = (document) => {
  const iin = authUser.value?.iin;
  if (!iin) return false;

  return (document?.parties || []).some((p) => {
    const signer = p.data?.attorney?.includes === true && p.data.attorney.person ? p.data.attorney.person : p;
    return signer.iin === iin && !p.sigex_sign_id;
  });
};

const preferredTabIndex = (data) => {
  if (hasMyUnsigned(data?.contract)) return 0;
  return 1;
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
    ["owner", "super_admin", "admin"].includes(role?.role_type_slug),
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

// Вкладки — в порядке подписания: сначала договор медиации, затем соглашение
const tabs_data = computed(() => [
  {
    name: "contract",
    title: t("pages.documents.contract.title"),
    icon: canViewDocument(currentAgreement.value.contract) ? "ph ph-file-text" : "ph ph-lock-simple",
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
  {
    name: "agreement",
    title: t("pages.documents.agreement.title"),
    icon: canViewDocument(currentAgreement.value.agreement) ? "ph ph-file-text" : "ph ph-lock-simple",
    ...signingBadge(currentAgreement.value.agreement),
    component: documentTab,
    props: {
      type: "agreement",
      document: currentAgreement.value.agreement,
      editable: !agreementFullySigned.value,
      isInitiator: isInitiator.value,
      // Подсказка «сначала подпишите договор» — если в нём осталась подпись пользователя
      contract: currentAgreement.value.contract,
      // Медиатору нечем подписать соглашение — вместо «Подписать» предлагаем пополнить пакет
      noSignatures: agreementNeedsSignatures.value,
      openSignaturesModal: () => openSignaturesModal({ fromAgreement: true }),
      fileTitle:
        currentAgreement.value.agreement.template_name ||
        currentAgreement.value.agreement.agreement_type_name ||
        "",
      createdAt: currentAgreement.value.agreement.created_at || "",
      openModal: requestEdit,
      openSignModal,
      openVerifySignModal,
    },
  }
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
  visitedSteps.value = new Set([1]);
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
  // Стороны — стопка аватаров и имена; инициатор — в окне соглашения
  {
    title: t("pages.documents.parties"),
    keyName: null,
  },
  // Договор и соглашение — одной колонкой «Ход подписания»; сортировка — по статусу соглашения
  {
    title: t("pages.documents.agreement.signing_progress"),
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

/* ---------- Пакет подписей ---------- */

// { payer, starter_only, welcome, balance, spent, open, packages, orders } —
// у администратора и обычного пользователя payer=false.
// Подпись списывается, когда соглашение подписано всеми (медиатор подписывает последним);
// без подписей медиатор не может подписать соглашение — создавать можно сколько угодно
// Общее состояние: значок в шапке и окно пакета (layouts/dashboard.vue) — те же данные
const { billing, load: loadBilling, openModal: openBillingModal } = useBilling();

// Окно пакета открыто из соглашения — после закрытия возвращаемся к соглашению
const openSignaturesModal = ({ fromAgreement = false } = {}) => {
  if (!fromAgreement) {
    openBillingModal();
    return;
  }

  agreementModalIsVisible.value = false;
  openBillingModal({ onClose: () => (agreementModalIsVisible.value = true) });
};

// Медиатор не может подписать это соглашение: платное, а подписей нет
const agreementNeedsSignatures = computed(
  () =>
    Boolean(billing.value?.payer) &&
    billing.value.balance < 1 &&
    Boolean(currentAgreement.value?.agreement?.signature_required),
);

// Сервер отказал в подписи: подписи кончились (например, потрачены в другой вкладке)
const isNoSignaturesError = (err) => err?.response?.data?.code === "no_signatures";

const showNoSignatures = () => {
  signModalIsViisible.value = false;
  signError.value = null;
  signQR.value = null;
  docMode.value = null;
  loadBilling();
  openSignaturesModal({ fromAgreement: true });
};


// Создавать соглашения можно и без подписей — платится только заключённое соглашение
const startCreate = () => openModal("create");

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

// Шаги мастера, на которых уже побывали (их компоненты созданы)
const visitedSteps = ref(new Set([1]));

watch(currentStep, (step) => {
  if (!visitedSteps.value.has(step)) {
    visitedSteps.value = new Set([...visitedSteps.value, step]);
  }
});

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
  // Счётчик на кнопке «Фильтры» — без поиска: поле поиска и так на виду
  activeFiltersCount.value = [...formData.entries()].filter(
    ([key, value]) => key !== "search" && String(value).trim() !== "",
  ).length;
  const searchActive = String(formData.get("search") || "").trim() !== "";
  const filterActive =
    activeFiltersCount.value > 0 || searchActive || !!actionFilter.value || !!mediatorFilter.value;

  if (actionFilter.value) {
    formData.append("action_filter", actionFilter.value);
  }

  if (mediatorFilter.value) {
    formData.append("mediator_id", mediatorFilter.value);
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

  // Другое соглашение — вкладку выбираем по данным (см. ниже); то же (перезагрузка
  // после подписи) — остаёмся на открытой
  const isOtherAgreement = uuid !== lastAgreementUuid.value;
  lastAgreementUuid.value = uuid;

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
      if (isOtherAgreement) agreementTabIndex.value = preferredTabIndex(response.data);
      currentAgreement.value = response.data;
      pendingModal.value = false;
      // Сервер отметил уведомления по этому документу прочитанными — обновляем колокольчик
      refreshNotifications();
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
        // Соглашений в работе стало больше — обновляем предупреждение о пакете
        loadBilling();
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
    // Новый текст присваиваем сразу: редакторы пунктов сами подхватывают изменения,
    // а карточки с теми же point_id переиспользуются (без пустого списка и мигания)
    // Копия: правки соглашения не должны менять загруженный шаблон
    points.value = clonePlain(template.data);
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

  // Текст одним окном — свой, типового для него нет: меняется только язык шапки и подписей
  if (isFreeText(points.value)) return;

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

  // Шаблон открывается в своём режиме, типовой текст — в том, что выбран сейчас
  const source = template?.data?.length
    ? template.data
    : freshContractText(docData.value?.contract_lang, isFreeText(contractPoints.value));

  // Редакторы пунктов сами подхватывают новый текст — пустой список не нужен
  contractPoints.value = clonePlain(source);
};

provide("contractPoints", contractPoints);
provide("myContractTemplates", myContractTemplates);
provide("getMyContractTemplates", getMyContractTemplates);
provide("selectContractTemplate", selectContractTemplate);
provide("typicalContractPoints", typicalContractPoints);
provide("freshContractText", freshContractText);
provide("freshAgreementText", freshAgreementText);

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
      pendingModal.value = false;

      if (isNoSignaturesError(err)) {
        showNoSignatures();
        return;
      }

      signError.value = {
        message: t("errors.server_error"),
        description: err?.response?.data?.message || err?.toString(),
        status: err?.response?.status || null,
      };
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
      pendingModal.value = false;

      if (isNoSignaturesError(err)) {
        showNoSignatures();
        return;
      }

      signError.value = {
        message: t("errors.server_error"),
        description: err?.response?.data?.message || err?.toString(),
        code: err?.response?.data?.code,
        status: err?.response?.status || null,
      };
      return;
    });
};

// Подпись сохранена — обновляем окно соглашения и строку в списке
const afterSigned = () => {
  const uuid = currentAgreement.value.agreement.uuid;
  closeSignModal();
  // Подписью медиатора соглашение завершилось — списана подпись из пакета
  loadBilling();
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

      if (isNoSignaturesError(err)) {
        showNoSignatures();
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
  showAllAgreements.value = false;
  dateFrom.value = "";
  dateTo.value = "";
  getAgreements();
};

// «Ничего не найдено»: сбросить и панель фильтров, и быстрый фильтр
const resetAllFilters = () => {
  actionFilter.value = null;
  mediatorFilter.value = null;
  mediatorFilterName.value = "";
  resetAgreementSearchFilter();
};

// Селекты, даты и чекбокс применяются сразу, текстовый поиск — с задержкой
const applyFilter = () => getAgreements();
const debounceSearch = debounceHandler(() => getAgreements(), 500);
const debounceAgreements = debounceHandler(() => getAgreements(), 300);

watch([actionFilter, mediatorFilter, sortKey, sortDirection], syncListQuery);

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
