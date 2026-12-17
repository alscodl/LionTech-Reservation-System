# =========================================================
# Build Stage: 소스를 Gradle로 빌드해서 실행용 jar를 만든다
#   JDK(컴파일러 포함)가 필요해서 무거운 이미지를 쓰지만, 이 단계는 최종 이미지에 남지 않는다
# =========================================================
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app

# 1) 빌드 설정 파일만 먼저 복사 → 의존성 다운로드
#    소스(src)보다 먼저 복사하면, 소스만 바뀌었을 때 이 단계는 캐시를 재사용해서 빌드가 빨라진다
COPY gradlew .
COPY gradle gradle
COPY build.gradle settings.gradle ./
#    실패를 숨기지 않도록 || true 없이 실행 (의존성 다운로드가 실패하면 여기서 바로 멈춤)
RUN chmod +x gradlew && ./gradlew dependencies --no-daemon -q

# 2) 소스 복사 후 실행용 jar 생성 (테스트는 로컬에서 하므로 -x test로 생략)
COPY src src
RUN ./gradlew bootJar -x test --no-daemon

# =========================================================
# Runtime Stage: 만들어진 jar만 가볍게 실행한다
#   JRE(실행만 가능)의 alpine 버전 → 이미지 크기가 훨씬 작다
# =========================================================
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# 컨테이너 기본 시간대(UTC)를 한국으로 → 로그 시각도 KST로 찍힘
ENV TZ=Asia/Seoul

# Build Stage에서 만든 jar만 가져온다 (소스·Gradle·JDK는 버려짐)
COPY --from=build /app/build/libs/*.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]